import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import * as notify from "@/lib/notify";
import * as asaas from "@/lib/asaas";
import { registrarErro } from "@/lib/observability";
import { registrarEventoFunil } from "@/lib/metricas";
import { iniciarPrazoExpress } from "@/lib/pagamento";

export const runtime = "nodejs";
export const maxDuration = 60;
const actions = { "finalize-report": "finalizar-pos-atendimento" } as const;

// Textos "estilo rastreio de encomenda" — cada etapa do Kanban de
// Acompanhamento vira um e-mail curto avisando o cliente que o caso avançou.
const KANBAN_EMAIL_POR_ETAPA: Record<string, { titulo: string; corpo: string }> = {
  pending: { titulo: "Seu caso entrou em acompanhamento", corpo: "Seu atendimento não termina por aqui — o contador vai continuar acompanhando a resolução do seu caso, e você recebe um aviso a cada etapa." },
  active: { titulo: "Seu caso está em análise", corpo: "O contador começou a analisar o seu caso. Assim que houver novidade, você é avisado por aqui." },
  docs: { titulo: "Precisamos de mais alguns documentos seus", corpo: 'Estamos com o seu caso, mas para continuar precisamos de documentos adicionais. Acesse sua área do cliente: o que falta está na Conversa, e você envia em Documentos.' },
  ready: { titulo: "Seu caso está pronto", corpo: "Está tudo encaminhado — a entrega final do seu atendimento está sendo preparada." },
  done: { titulo: "Seu atendimento foi concluído!", corpo: "Seu caso foi concluído. Acesse sua área de cliente para conferir o relatório e os detalhes." },
};

const EXPRESS_AVISO_POR_STATUS: Record<string, [string, string]> = {
  em_analise: ["Seu Atendimento Express entrou em análise", "Recebemos sua triagem e o contador iniciou a análise do caso."],
  em_execucao: ["Seu Atendimento Express está em execução", "A análise foi concluída e o serviço contratado está sendo executado."],
  aguardando_documentos: ["Precisamos de um documento para continuar", "Acesse sua Área do Cliente e confira os documentos do caso. Assim que recebermos o complemento, o serviço continuará."],
  pronto_envio: ["Seu resultado está sendo preparado", "A execução terminou e o relatório final está sendo preparado para entrega."],
};

function horaPainel(): string {
  return new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data: staff } = await supabase.from("staff").select("id,role,name,nome,email").eq("id", userId).maybeSingle();
  if (!staff) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const action = typeof body?.action === "string" ? body.action : "";

  // Excluir conversas inteiras (chat, WhatsApp ou Mensagens da área do cliente): só administrador.
  if (action === "excluir-conversa" || action === "excluir-caixa") {
    if (staff.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const clienteId = typeof body?.clienteId === "string" ? body.clienteId.trim() : "";
    if (!clienteId) return NextResponse.json({ error: "invalid_client" }, { status: 400 });
    const admin = adminClient();
    if (!admin) return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
    let apagadas = 0;
    if (action === "excluir-conversa") {
      const canal = body?.canal === "whatsapp" ? "whatsapp" : "chat";
      const base = admin.from("mensagens").delete({ count: "exact" }).eq("cliente_id", clienteId);
      const { error, count } = canal === "whatsapp" ? await base.eq("canal", "whatsapp") : await base.or("canal.is.null,canal.neq.whatsapp");
      if (error) {
        await registrarErro(admin, { origem: "api/operations", codigo: "delete_failed", mensagem: error.message, rota: "/api/operations", contexto: { action } });
        return NextResponse.json({ error: "delete_failed" }, { status: 400 });
      }
      apagadas = count ?? 0;
      // Sem mensagens, o cliente ainda aparecia na fila pelo status: tira da fila.
      if (canal === "chat") await admin.from("clientes").update({ status: "inativo" }).eq("id", clienteId).in("status", ["active", "pending", "waiting", "locked"]);
    } else {
      const assunto = typeof body?.assunto === "string" ? body.assunto : null;
      let consulta = admin.from("caixa_postal").delete({ count: "exact" }).eq("cliente_ref", clienteId);
      if (assunto !== null) consulta = assunto === "" ? consulta.is("assunto", null) : consulta.eq("assunto", assunto);
      const { error, count } = await consulta;
      if (error) {
        await registrarErro(admin, { origem: "api/operations", codigo: "delete_failed", mensagem: error.message, rota: "/api/operations", contexto: { action } });
        return NextResponse.json({ error: "delete_failed" }, { status: 400 });
      }
      apagadas = count ?? 0;
    }
    return NextResponse.json({ ok: true, apagadas }, { headers: { "Cache-Control": "private, no-store" } });
  }

  // Recusar (a equipe não consegue realizar) devolvendo o pagamento, ou excluir de vez.
  if (action === "recusar" || action === "excluir") {
    const alvo = body?.alvo === "agendamento" ? "agendamentos" : body?.alvo === "express" ? "atendimentos_express" : "";
    const id = Number(body?.id);
    if (!alvo || !Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "invalid_case" }, { status: 400 });
    const admin = adminClient();
    if (!admin) return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
    if (action === "excluir") {
      if (staff.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });
      if (alvo === "atendimentos_express") await admin.from("tarefas").delete().eq("caso_ref", `express:${id}`);
      const { error } = await admin.from(alvo).delete().eq("id", id);
      if (error) {
        await registrarErro(admin, { origem: "api/operations", codigo: "delete_failed", mensagem: error.message, rota: "/api/operations", contexto: { action, alvo } });
        return NextResponse.json({ error: "delete_failed" }, { status: 400 });
      }
      return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
    }

    const motivo = typeof body?.motivo === "string" ? body.motivo.trim().slice(0, 400) : "";
    const { data: caso } = await admin.from(alvo).select("id,status,cobranca_id,cliente_ref").eq("id", id).maybeSingle();
    if (!caso) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (["concluido", "recusado", "done"].includes(String(caso.status))) return NextResponse.json({ error: "already_closed" }, { status: 409 });

    const { data: cob } = caso.cobranca_id ? await admin.from("cobrancas").select("id,status,asaas_payment_id,origem,valor_cents,billing_type").eq("id", caso.cobranca_id).maybeSingle() : { data: null };
    // estorno: "pedido" (Asaas aceitou devolver), "ja_pedido", "sem_pagamento" (nada a devolver) ou "manual" (pagou com crédito/equipe)
    let estorno: "pedido" | "ja_pedido" | "sem_pagamento" | "manual" = "sem_pagamento";
    if (cob) {
      if (["refunded", "refund_requested", "refund_in_progress"].includes(String(cob.status))) estorno = "ja_pedido";
      else if (cob.asaas_payment_id && cob.status === "paid" && asaas.isConfigured()) {
        try {
          await asaas.refundPayment(cob.asaas_payment_id, `Atendimento recusado${motivo ? `: ${motivo}` : ""}`);
          await admin.from("cobrancas").update({ status: "refund_requested" }).eq("id", cob.id);
          estorno = "pedido";
        } catch (e) {
          await registrarErro(admin, { origem: "api/operations", codigo: "refund_failed", mensagem: (e as Error).message, rota: "/api/operations", contexto: { action, alvo, cobranca: cob.id } });
          return NextResponse.json({ error: "refund_failed", detail: (e as Error).message }, { status: 502 });
        }
      } else if (cob.status === "paid" && (cob.valor_cents || 0) > 0) estorno = "manual";
    }

    const agora = new Date().toISOString();
    const { error: upErr } = alvo === "atendimentos_express"
      ? await admin.from("atendimentos_express").update({ status: "recusado", recusado_em: agora, motivo_recusa: motivo || null, updated_at: agora }).eq("id", id)
      : await admin.from("agendamentos").update({ status: "cancelled", recusado_em: agora, motivo_recusa: motivo || null }).eq("id", id);
    if (upErr) {
      await registrarErro(admin, { origem: "api/operations", codigo: "refuse_failed", mensagem: upErr.message, rota: "/api/operations", contexto: { action, alvo } });
      return NextResponse.json({ error: "refuse_failed", estorno }, { status: 400 });
    }

    if (caso.cliente_ref) {
      const { data: cliente } = await admin.from("clientes").select("name,email,phone").eq("id", caso.cliente_ref).maybeSingle();
      const seguro = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      // Prazo padrão da devolução, conforme a forma de pagamento.
      const prazo = cob?.billing_type === "CREDIT_CARD"
        ? "em até 30 dias, conforme a operadora do cartão (pode aparecer na fatura seguinte)"
        : cob?.billing_type === "PIX"
          ? "em até 48 horas, pelo mesmo Pix"
          : "em até 48 horas se foi Pix, ou em até 30 dias se foi cartão de crédito";
      const devolucao = estorno === "pedido" || estorno === "ja_pedido"
        ? `<p><strong>Devolução:</strong> o valor pago será devolvido ${prazo}.</p>`
        : estorno === "manual"
          ? "<p>Nossa equipe vai falar com você sobre a devolução do valor.</p>"
          : "";
      const textoMotivo = motivo ? `<p><strong>Motivo:</strong> ${seguro(motivo)}</p>` : "";
      await notify.notifyCliente(cliente, "Não conseguimos realizar o seu atendimento", `<p>Infelizmente não conseguimos realizar o seu atendimento.</p>${textoMotivo}${devolucao}<p>Se tiver dúvidas, é só responder por aqui.</p>`);
    }
    return NextResponse.json({ ok: true, estorno }, { headers: { "Cache-Control": "private, no-store" } });
  }

  if (action === "express-assign") {
    const id = Number(body?.id);
    const requestedId = typeof body?.responsavelId === "string" ? body.responsavelId : "";
    if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "invalid_case" }, { status: 400 });
    if (requestedId && requestedId !== userId && staff.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const target = requestedId ? (await supabase.from("staff").select("id,name,nome,email").eq("id", requestedId).maybeSingle()).data : null;
    if (requestedId && !target) return NextResponse.json({ error: "staff_not_found" }, { status: 404 });
    const responsibleName = target ? target.nome || target.name || target.email : null;
    const { data, error } = await supabase
      .from("atendimentos_express")
      .update({ responsavel_id: target?.id || null, responsavel_nome: responsibleName, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("id,responsavel_id,responsavel_nome")
      .single();
    if (error || !data) {
      await registrarErro(adminClient(), { origem: "api/operations", codigo: "assignment_failed", mensagem: error?.message || "Sem dados retornados", rota: "/api/operations", contexto: { action } });
      return NextResponse.json({ error: "assignment_failed" }, { status: 400 });
    }
    return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
  }

  // Move um cliente entre as etapas do Kanban de Acompanhamento — e manda o
  // e-mail de "seu caso avançou" (por isso passa pelo servidor, não pelo
  // navegador direto: depende da RESEND_API_KEY).
  if (action === "kanban-stage") {
    const admin = adminClient();
    if (!admin) return NextResponse.json({ error: "service_role_not_configured" }, { status: 503 });
    const clientId = typeof body?.clientId === "string" ? body.clientId : "";
    const status = typeof body?.status === "string" ? body.status : "";
    if (!clientId || !["pending", "active", "docs", "ready", "done", "recorrencia"].includes(status)) {
      return NextResponse.json({ error: "invalid_params" }, { status: 400 });
    }
    const { data: linha } = await admin.from("configuracoes").select("valor").eq("chave", "kanban_etapas").maybeSingle();
    const etapas = (linha?.valor && typeof linha.valor === "object" && !Array.isArray(linha.valor) ? linha.valor : {}) as Record<string, string>;
    etapas[clientId] = status;
    const { error } = await admin.from("configuracoes").upsert({ chave: "kanban_etapas", valor: etapas as never }, { onConflict: "chave" });
    if (error) {
      await registrarErro(admin, { origem: "api/operations", codigo: "kanban_update_failed", mensagem: error.message, rota: "/api/operations", contexto: { clientId, status } });
      return NextResponse.json({ error: "kanban_update_failed" }, { status: 500 });
    }

    const copy = KANBAN_EMAIL_POR_ETAPA[status];
    if (copy) {
      const { data: cliente } = await admin.from("clientes").select("*").eq("id", clientId).single();
      if (cliente) void notify.notifyCliente(cliente, copy.titulo, copy.corpo);
    }

    // Segundo gatilho de recorrência (o primeiro é o botão "Ativar" manual na
    // aba Recorrência do dossiê): mover o card para "Recorrência" já ativa o
    // acompanhamento mensal sozinho — porte 1:1 de moverParaRecorrencia (app.js).
    if (status === "recorrencia") {
      const { data: cliente } = await admin.from("clientes").select("*").eq("id", clientId).single();
      if (cliente && !cliente.recorrente) {
        const valor = Number(cliente.honorarios) || 0;
        if (valor <= 0) {
          return NextResponse.json({ ok: true, status, recurrenceActivated: false, recurrenceMessage: 'Cliente movido para Recorrência. Defina o valor mensal em Clientes → aba "Clientes Recorrentes" para ativar a cobrança.' });
        }
        if (!asaas.isConfigured()) {
          return NextResponse.json({ ok: true, status, recurrenceActivated: false, recurrenceMessage: "Cliente movido para Recorrência. Cadastre a chave do Asaas para ativar a cobrança automaticamente." });
        }
        try {
          const customerId = await asaas.createCustomer({
            name: cliente.name,
            cpfCnpj: cliente.cpf || cliente.id,
            email: cliente.email || undefined,
            postalCode: cliente.cep || undefined,
            address: cliente.endereco || undefined,
            addressNumber: cliente.numero || undefined,
            province: cliente.bairro || undefined,
          });
          const diaVenc = 10;
          const hoje = new Date();
          let ano = hoje.getFullYear();
          let mes = hoje.getMonth();
          if (hoje.getDate() >= diaVenc) { mes += 1; if (mes > 11) { mes = 0; ano += 1; } }
          const nextDueDate = new Date(ano, mes, diaVenc).toISOString().slice(0, 10);
          const subscription = await asaas.createSubscription({ customerId, value: valor, description: `Acompanhamento mensal — ${cliente.name}`, nextDueDate });
          await admin.from("clientes").update({ recorrente: true, recorrente_tipo: "Acompanhamento mensal", recorrente_dia_venc: diaVenc, asaas_subscription_id: subscription.id }).eq("id", clientId);
          await admin.from("assinaturas_historico").insert({ cliente_ref: clientId, tipo: "Acompanhamento mensal", valor_cents: Math.round(valor * 100), dia_vencimento: diaVenc, asaas_subscription_id: subscription.id, status: "ativa", created_by: userId });
          await registrarEventoFunil(admin, "assinatura_ativada", { clienteRef: clientId, origem: "painel_contador_kanban", metadata: { valorCents: Math.round(valor * 100), tipo: "Acompanhamento mensal" } });
          return NextResponse.json({ ok: true, status, recurrenceActivated: true, recurrenceMessage: "Cliente movido para Recorrência e cobrança mensal ativada." });
        } catch (e) {
          const err = e as { message?: string };
          await registrarErro(admin, { origem: "api/operations", codigo: "kanban_recurrence_activation_failed", mensagem: err.message || "erro desconhecido", rota: "/api/operations", contexto: { clientId } });
          return NextResponse.json({ ok: true, status, recurrenceActivated: false, recurrenceMessage: 'Cliente movido para Recorrência. Não foi possível ativar a cobrança automática — ative manualmente em Clientes → aba "Clientes Recorrentes".' });
        }
      }
    }

    return NextResponse.json({ ok: true, status });
  }

  // Centraliza as mudanças do Atendimento Express no servidor: registra o
  // responsável e envia os avisos sem expor as credenciais dos provedores ao
  // navegador.
  if (action === "express-status") {
    const admin = adminClient();
    if (!admin) return NextResponse.json({ error: "service_role_not_configured" }, { status: 503 });
    const id = Number(body?.id);
    const status = typeof body?.status === "string" ? body.status : "";
    const permitidos = ["aguardando_triagem", "em_analise", "em_execucao", "aguardando_documentos", "pronto_envio", "concluido", "cancelado"];
    if (!id || !permitidos.includes(status)) return NextResponse.json({ error: "invalid_params" }, { status: 400 });

    const { data: atual, error: atualError } = await admin.from("atendimentos_express").select("*").eq("id", id).maybeSingle();
    if (atualError || !atual) return NextResponse.json({ error: "atendimento_express_not_found" }, { status: 404 });
    if (status === "concluido") {
      const { data: entrega } = await admin.from("relatorios").select("id").eq("atendimento_express_id", id).eq("status", "entregue").order("entregue_em", { ascending: false }).limit(1).maybeSingle();
      if (!entrega) return NextResponse.json({ error: "resultado_ainda_nao_entregue" }, { status: 409 });
    }

    const agora = new Date().toISOString();
    const patch: Record<string, unknown> = { status, updated_at: agora };
    if (status === "em_execucao") {
      patch.iniciado_em = atual.iniciado_em || agora;
      patch.responsavel_id = atual.responsavel_id || userId;
      patch.responsavel_nome = atual.responsavel_nome || staff.nome || staff.name || staff.email || "Equipe Olá, Contador";
    }
    if (status === "concluido") patch.concluido_em = atual.concluido_em || agora;
    const { data, error } = await admin
      .from("atendimentos_express")
      .update(patch as never)
      .eq("id", id)
      .select("*")
      .single();
    if (error) {
      await registrarErro(admin, { origem: "api/operations", codigo: "express_update_failed", mensagem: error.message, rota: "/api/operations", contexto: { id, status } });
      return NextResponse.json({ error: "express_update_failed", detail: error.message }, { status: 500 });
    }

    let atendimento = data;
    if (atual.status === "aguardando_triagem" && ["em_analise", "em_execucao", "pronto_envio"].includes(status)) {
      await iniciarPrazoExpress(admin, id);
      const { data: comPrazo } = await admin.from("atendimentos_express").select("*").eq("id", id).maybeSingle();
      if (comPrazo) atendimento = comPrazo;
    }

    if (atual.status !== status) {
      const { data: cliente } = await admin.from("clientes").select("*").eq("id", atual.cliente_ref).maybeSingle();
      const copy = EXPRESS_AVISO_POR_STATUS[status];
      if (cliente && copy) void notify.notifyCliente(cliente, copy[0], copy[1]);
      await admin.from("notificacoes").insert({
        text: `Atendimento Express #${id}: ${status.replaceAll("_", " ")}${patch.responsavel_nome ? ` · ${patch.responsavel_nome}` : ""}.`,
        time: horaPainel(),
        unread: true,
        cliente_ref: atual.cliente_ref,
      });
    }
    return NextResponse.json({ ok: true, atendimento });
  }

  // finalize-report ainda não foi portado nativamente (entrega multicanal com
  // retry + RPC transacional finalizar_pos_atendimento) — continua no legado
  // por enquanto.
  if (!(action in actions)) return NextResponse.json({ error: "invalid_action" }, { status: 400 });
  const { data: session } = await supabase.auth.getSession();
  const token = session.session?.access_token;
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const payload = { ...body };
  delete payload.action;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 55000);
  try {
    const response = await fetch(`https://www.olacontador.com.br/api/status?acao=${actions[action as keyof typeof actions]}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: controller.signal,
    });
    const text = await response.text();
    return new NextResponse(text, { status: response.status, headers: { "Content-Type": response.headers.get("content-type") || "application/json", "Cache-Control": "private, no-store" } });
  } catch (error) {
    const codigo = error instanceof Error && error.name === "AbortError" ? "operation_timeout" : "operation_unavailable";
    await registrarErro(adminClient(), { origem: "api/operations", codigo, mensagem: error instanceof Error ? error.message : String(error), rota: "/api/operations", contexto: { action } });
    return NextResponse.json({ error: codigo }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}
