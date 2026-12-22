// Confirmação de cobrança Asaas (compartilhado pelo checkout público, o
// polling de status e o webhook). Usa sempre o cliente admin (service_role)
// porque cria conta/agendamento/notificação cross-cliente, fora do que RLS
// permitiria pro próprio usuário.
import { CONFIG_VIDEO, CONVERSA_ID, CONVERSA_NOME, linkDeVideo } from "@/lib/conversa";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./supabase/database.types";
import * as asaas from "./asaas";
import * as notify from "./notify";
import { registrarEventoFunil } from "./metricas";
import { alertarEquipe } from "./alertas";
import { getServicoBySlug } from "./servicos";
import { HEXX_WHATSAPP_VISIVEL, linkWhatsApp } from "./contato";

type Admin = SupabaseClient<Database>;
type Cobranca = Database["public"]["Tables"]["cobrancas"]["Row"];
type Cliente = Database["public"]["Tables"]["clientes"]["Row"];

const SITE_URL = process.env.SITE_URL || "https://www.olacontador.com.br";
const LIMITE_RESUMO = 150;

export function nowTime(): string {
  return new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

// Prazo de entrega comercial do Atendimento Express: quantidade de dias úteis configurada
// em cada plano, contada do primeiro envio do caso pelo cliente. Até esse envio
// (status aguardando_triagem) o valor salvo é só provisório e não vale como prazo.
export function prazoExpressEmDiasUteis(inicio: Date = new Date(), quantidade = 2): Date {
  const prazo = new Date(inicio);
  let restantes = Math.min(10, Math.max(1, parseInt(String(quantidade), 10) || 2));
  while (restantes > 0) {
    prazo.setDate(prazo.getDate() + 1);
    if (prazo.getDay() !== 0 && prazo.getDay() !== 6) restantes--;
  }
  return prazo;
}

export async function registrarAtendimentoExpress(
  admin: Admin,
  dados: { cobrancaId: number; clienteRef: string | null; servicoId?: string | null; assunto?: string | null; prazoDiasUteis?: number | null; contratadoEm?: string | Date | null }
): Promise<boolean> {
  const contratadoEm = dados.contratadoEm ? new Date(dados.contratadoEm) : new Date();
  const prazoConclusao = prazoExpressEmDiasUteis(contratadoEm, dados.prazoDiasUteis || 2).toISOString();
  const payload = {
    cobranca_id: dados.cobrancaId,
    cliente_ref: dados.clienteRef || "",
    servico_id: dados.servicoId || null,
    assunto: dados.assunto || "Atendimento Express",
    status: "aguardando_triagem",
    contratado_em: contratadoEm.toISOString(),
    prazo_conclusao_em: prazoConclusao,
    updated_at: new Date().toISOString(),
  };
  const { error } = await admin.from("atendimentos_express").upsert(payload, { onConflict: "cobranca_id", ignoreDuplicates: true });
  if (error) {
    console.error("registro do Atendimento Express falhou:", error.message);
    return false;
  }
  const { data: atendimento } = await admin.from("atendimentos_express").select("id").eq("cobranca_id", dados.cobrancaId).maybeSingle();
  if (atendimento) {
    const caseRef = `express:${atendimento.id}`;
    const { data: existente } = await admin.from("tarefas").select("id").eq("caso_ref", caseRef).maybeSingle();
    if (!existente) {
      await admin.from("tarefas").insert({
        texto: `Executar e entregar ${payload.assunto}`,
        feita: false,
        cliente_ref: dados.clienteRef,
        caso_ref: caseRef,
        data_inicial: contratadoEm.toISOString(),
        data_final: prazoConclusao,
      });
    }
  }
  return true;
}

// O prazo só começa quando o cliente dá condição de trabalhar: no envio do caso
// (ou quando a equipe inicia a análise com o que recebeu por outro canal).
export async function iniciarPrazoExpress(admin: Admin, atendimentoId: number, inicio: Date = new Date()) {
  const { data: atendimento } = await admin.from("atendimentos_express").select("id,servico_id").eq("id", atendimentoId).maybeSingle();
  if (!atendimento) return;
  const { data: servico } = await admin.from("servicos").select("prazo_express_dias_uteis").eq("id", atendimento.servico_id || "").maybeSingle();
  const prazo = prazoExpressEmDiasUteis(inicio, servico?.prazo_express_dias_uteis || 2).toISOString();
  const { error } = await admin.from("atendimentos_express").update({ prazo_conclusao_em: prazo, alerta_sla_em: null, updated_at: new Date().toISOString() }).eq("id", atendimentoId);
  if (error) {
    console.error("início do prazo falhou:", error.message);
    return;
  }
  await admin.from("tarefas").update({ data_inicial: inicio.toISOString(), data_final: prazo }).eq("caso_ref", `express:${atendimentoId}`);
}

// Login mais simples possível pro cliente: em vez de mandar ele pra tela de
// login pra pedir um link, o link de acesso já chega pronto no e-mail assim
// que o pagamento confirma. Um único clique, sem senha, sem digitar nada.
export async function enviarLinkDeAcesso(admin: Admin, email: string | null | undefined) {
  if (!email) return;
  try {
    const { error } = await admin.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: SITE_URL + "/auth/callback" } });
    if (error) console.error("envio do link de acesso falhou:", error.message);
  } catch (e) {
    console.error("envio do link de acesso falhou:", (e as Error).message);
  }
}

type DadosCliente = {
  name: string;
  email: string;
  phone: string;
  sexo?: string | null;
  cep?: string | null;
  endereco?: string | null;
  numero?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  estado?: string | null;
  assunto?: string | null;
  slug?: string | null;
  summary?: string | null;
  modalidade: string;
  canal_resultado: string;
  codigo_desconto?: string | null;
};

// Idempotente: se pago, cria o agendamento/cliente/conta uma única vez.
export async function confirmCobranca(admin: Admin, cob: Cobranca): Promise<{ status: string; appointmentId: number | null }> {
  const dadosCliente = cob.dados_cliente as DadosCliente | null;
  const modoCobranca = cob.modalidade === "sem_agendamento" || dadosCliente?.modalidade === "sem_agendamento" ? "sem_agendamento" : "agendado";

  if (cob.status === "paid" && modoCobranca === "sem_agendamento") {
    const { data: servicoPago } = await admin.from("servicos").select("*").eq("id", cob.servico_id || "").maybeSingle();
    await registrarAtendimentoExpress(admin, {
      cobrancaId: cob.id,
      clienteRef: cob.cliente_ref,
      servicoId: cob.servico_id,
      assunto: dadosCliente?.assunto || servicoPago?.name,
      prazoDiasUteis: servicoPago?.prazo_express_dias_uteis,
      contratadoEm: cob.paid_at || cob.created_at,
    });
    return { status: "paid", appointmentId: null };
  }
  if (cob.status === "paid" && cob.appointment_id) {
    return { status: "paid", appointmentId: cob.appointment_id };
  }

  const payment = await asaas.getPayment(cob.asaas_payment_id || "");
  if (!asaas.PAID_STATUSES.includes(payment.status)) return { status: "pending", appointmentId: null };

  // Trava atômica: o polling da tela de checkout e o webhook do Asaas podem
  // chegar quase juntos, os dois vendo cob.status ainda como "pending". Sem
  // isso, os dois rodariam o bloco inteiro abaixo (criação de cliente, nota
  // fiscal, notificações) em duplicidade. Só quem conseguir virar o status
  // pra "paid" primeiro processa; o outro herda o resultado já pronto.
  const confirmadoEm = new Date();
  const { data: claimed } = await admin
    .from("cobrancas")
    .update({ status: "paid", paid_at: confirmadoEm.toISOString() })
    .eq("id", cob.id)
    .neq("status", "paid")
    .select("appointment_id")
    .maybeSingle();
  if (!claimed) {
    const { data: fresh } = await admin.from("cobrancas").select("appointment_id").eq("id", cob.id).maybeSingle();
    return { status: "paid", appointmentId: fresh?.appointment_id ?? null };
  }

  // Código de desconto só é baixado agora, com o dinheiro confirmado.
  if (dadosCliente?.codigo_desconto) {
    const { data: baixado } = await admin
      .from("creditos")
      .update({ status: "usado", usado_em: confirmadoEm.toISOString(), cliente_ref: cob.cliente_ref, cobranca_id: cob.id })
      .eq("codigo", dadosCliente.codigo_desconto)
      .eq("status", "ativo")
      .select("id")
      .maybeSingle();
    if (!baixado) await alertarEquipe(admin, `Conferir código de desconto: ${dadosCliente.name}`, [`Cobrança #${cob.id} paga com o código ${dadosCliente.codigo_desconto}, que já não estava ativo.`], { clienteRef: cob.cliente_ref || undefined });
  }

  let appointmentId = cob.appointment_id;
  if (!appointmentId) {
    const { data: servico } = await admin.from("servicos").select("*").eq("id", cob.servico_id || "").single();
    let cliente: Cliente | null = null;
    if (cob.cliente_ref) {
      const { data } = await admin.from("clientes").select("*").eq("id", cob.cliente_ref).maybeSingle();
      cliente = data;
    }

    // O cliente só nasce agora — pagamento confirmado — pra nunca sobrar
    // registro de quem gerou o Pix e desistiu. Os dados do formulário ficaram
    // guardados em cobrancas.dados_cliente desde o checkout até este momento.
    if (dadosCliente) {
      const d = dadosCliente;
      const modalidade = modoCobranca;
      const canalResultado = cob.canal_resultado === "whatsapp" || d.canal_resultado === "whatsapp" ? "whatsapp" : "email";
      const enderecoCampos = { cep: d.cep || null, endereco: d.endereco || null, numero: d.numero || null, bairro: d.bairro || null };
      // Aciona a triagem obrigatória no primeiro login. Só em clientes NOVOS —
      // quem já tinha conta e comprou de novo não volta a ficar preso nessa tela.
      const onboardingCampos = {
        onboarding_pendente: true,
        atendimento_modalidade: modalidade,
        canal_resultado: canalResultado,
        sem_agendamento_recebido_em: modalidade === "sem_agendamento" ? new Date().toISOString() : null,
      };

      if (!cliente) {
        const basePayload = {
          id: cob.cliente_ref!,
          name: d.name,
          cpf: cob.cliente_ref,
          email: d.email,
          phone: d.phone,
          sexo: d.sexo || null,
          cidade: d.cidade || null,
          estado: d.estado || null,
          tax_type: servico?.name || null,
          honorarios: servico ? Math.round(servico.price_cents / 100) : null,
          status: "pending",
        };
        const { data: novoCliente, error: erroCliente } = await admin
          .from("clientes")
          .insert({ ...basePayload, ...enderecoCampos, ...onboardingCampos })
          .select()
          .single();
        if (erroCliente) console.error("criação do cliente na confirmação falhou:", erroCliente.message);
        cliente = novoCliente || null;
      } else {
        // Já existia (comprou de novo). NUNCA sobrescreve contato já cadastrado
        // com o que veio agora no formulário: o checkout é público, sem login,
        // então nada garante que quem digitou este CPF/CNPJ é o dono dele —
        // sobrescrever e-mail/telefone aqui seria um jeito trivial de sequestrar
        // a conta de outra pessoa. Só completa o que ainda estiver vazio.
        const baseUpdate: Record<string, unknown> = {
          atendimento_modalidade: modalidade,
          canal_resultado: canalResultado,
          sem_agendamento_recebido_em: modalidade === "sem_agendamento" ? new Date().toISOString() : null,
        };
        // Uma nova compra sem agendamento sempre abre a triagem do caso, mesmo
        // para quem já era cliente.
        if (modalidade === "sem_agendamento") baseUpdate.onboarding_pendente = true;
        if (!cliente.email && d.email) baseUpdate.email = d.email;
        if (!cliente.phone && d.phone) baseUpdate.phone = d.phone;
        if (!cliente.sexo && d.sexo) baseUpdate.sexo = d.sexo;
        if (!cliente.cidade && d.cidade) baseUpdate.cidade = d.cidade;
        if (!cliente.estado && d.estado) baseUpdate.estado = d.estado;
        const enderecoSoVazio: Record<string, unknown> = {};
        if (!cliente.cep && enderecoCampos.cep) enderecoSoVazio.cep = enderecoCampos.cep;
        if (!cliente.endereco && enderecoCampos.endereco) enderecoSoVazio.endereco = enderecoCampos.endereco;
        if (!cliente.numero && enderecoCampos.numero) enderecoSoVazio.numero = enderecoCampos.numero;
        if (!cliente.bairro && enderecoCampos.bairro) enderecoSoVazio.bairro = enderecoCampos.bairro;
        if (Object.keys(baseUpdate).length || Object.keys(enderecoSoVazio).length) {
          await admin
            .from("clientes")
            .update({ ...baseUpdate, ...enderecoSoVazio } as never)
            .eq("id", cliente.id);
          Object.assign(cliente, baseUpdate, enderecoSoVazio);
        }
      }
      if (cliente && (d.assunto || d.summary)) {
        // Status 'rascunho', não 'enviada': isto é só o resumo que a pessoa
        // escreveu na hora de agendar, pré-preenchendo o formulário da
        // triagem. Se nascesse como 'enviada' a triagem obrigatória pós-
        // pagamento nunca aconteceria de verdade.
        await admin.from("triagens").upsert(
          {
            cobranca_id: cob.id,
            cliente_ref: cliente.id,
            assunto: d.assunto || servico?.name || "",
            descricao: d.summary ? String(d.summary).slice(0, LIMITE_RESUMO) : null,
            status: "rascunho",
          },
          { onConflict: "cobranca_id", ignoreDuplicates: true }
        );
      }
    }

    // Recompra feita já dentro do portal não carrega dados_cliente, porque a
    // identidade vem da sessão. Ainda assim a modalidade e o canal pertencem
    // ao novo caso e precisam assumir o fluxo atual do cliente.
    if (cliente && !dadosCliente) {
      const patchModalidade: Record<string, unknown> = {
        atendimento_modalidade: modoCobranca,
        canal_resultado: cob.canal_resultado === "whatsapp" ? "whatsapp" : "email",
        sem_agendamento_recebido_em: modoCobranca === "sem_agendamento" ? new Date().toISOString() : null,
      };
      if (modoCobranca === "sem_agendamento") patchModalidade.onboarding_pendente = true;
      await admin
        .from("clientes")
        .update(patchModalidade as never)
        .eq("id", cliente.id);
      Object.assign(cliente, patchModalidade);
    }

    if (modoCobranca !== "sem_agendamento") {
      const { data: appt } = await admin
        .from("agendamentos")
        .upsert(
          {
            cobranca_id: cob.id,
            cliente_ref: cob.cliente_ref,
            client_name: cliente ? cliente.name : cob.cliente_ref || "",
            date: cob.appt_date || "A definir",
            time: cob.appt_time || "",
            tax_type: servico?.name || "",
            status: "pending",
          },
          { onConflict: "cobranca_id", ignoreDuplicates: true }
        )
        .select()
        .maybeSingle();
      if (!appt) {
        const { data: existente } = await admin.from("agendamentos").select("id").eq("cobranca_id", cob.id).maybeSingle();
        appointmentId = existente ? existente.id : null;
      } else {
        appointmentId = appt.id;
      }
    }

    if (appointmentId) await admin.from("cobrancas").update({ appointment_id: appointmentId }).eq("id", cob.id);
    await registrarEventoFunil(admin, "pagamento_confirmado", {
      cobrancaId: cob.id,
      clienteRef: cob.cliente_ref || undefined,
      servicoId: cob.servico_id || undefined,
      origem: cob.origem || "plataforma",
      metadata: { valorCents: cob.valor_cents, descontoCents: cob.desconto_cents || 0 },
    });
    if (modoCobranca === "sem_agendamento") {
      await registrarAtendimentoExpress(admin, {
        cobrancaId: cob.id,
        clienteRef: cob.cliente_ref,
        servicoId: cob.servico_id,
        assunto: dadosCliente?.assunto || servico?.name,
        prazoDiasUteis: servico?.prazo_express_dias_uteis,
        contratadoEm: confirmadoEm,
      });
    }
    await admin.from("notificacoes").insert({
      text:
        modoCobranca === "sem_agendamento"
          ? `Atendimento Express recebido: ${cliente ? cliente.name : cob.cliente_ref} contratou ${servico?.name || ""}.`
          : `Pagamento confirmado: ${cliente ? cliente.name : cob.cliente_ref} agendou ${servico?.name || ""}.`,
      time: nowTime(),
      unread: true,
      cliente_ref: cob.cliente_ref,
    });

    // Só agora — pagamento confirmado — nasce a conta de acesso do cliente.
    // Erro aqui não derruba a confirmação: o agendamento já está garantido.
    if (cliente && cliente.email && !cliente.user_id) {
      try {
        const { data: novoUser, error: erroAuth } = await admin.auth.admin.createUser({ email: cliente.email, email_confirm: true });
        if (!erroAuth && novoUser?.user) {
          await admin.from("clientes").update({ user_id: novoUser.user.id }).eq("id", cliente.id);
        } else if (erroAuth) {
          console.error("criação de conta do cliente falhou:", erroAuth.message);
        }
      } catch (e) {
        console.error("criação de conta do cliente falhou:", (e as Error).message);
      }
    }
    if (cliente?.email) await enviarLinkDeAcesso(admin, cliente.email);

    if (notify.anyConfigured() && cliente) {
      const valor = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format((cob.valor_cents || 0) / 100);
      const item = dadosCliente?.slug ? getServicoBySlug(dadosCliente.slug) : undefined;
      const perfil = item?.categorySlug || (cob.servico_id === "pf" ? "pessoa-fisica" : cob.servico_id === "consulta" ? "pequenas-empresas" : "mei");
      const nomeServico = item?.shortTitle || servico?.name || "atendimento";
      const docs = (item?.documentosNecessarios || []).slice(0, 4);
      const acessoReceita = perfil === "pessoa-fisica"
        ? "Para resolver na Receita, a equipe entra no seu gov.br. A senha você guarda no cofre da sua área, nunca pelo chat, e ela é apagada depois do uso."
        : "Se for preciso agir pela empresa na Receita, você nos dá uma procuração no e-CAC. Não precisa passar nenhuma senha.";
      const proximos = [
        "Entre na sua área do cliente. O link de acesso chega em outro e-mail, sem precisar de senha.",
        docs.length
          ? `Se ainda não enviou, mande o que precisamos e conte o que aconteceu. É a partir desse envio que o prazo começa a contar. Costuma ser:<ul style="margin:6px 0 0;padding-left:18px;font-size:13.5px;color:#5E6A65;">${docs.map((d) => `<li style="margin-bottom:3px;">${d}</li>`).join("")}</ul>`
          : "Se ainda não enviou, mande os documentos e conte o que aconteceu. É a partir desse envio que o prazo começa a contar.",
        acessoReceita,
        `Aguarde o prazo${item?.prazo ? ` (${item.prazo.charAt(0).toLowerCase()}${item.prazo.slice(1)})` : ""}. Um contador com CRC cuida de tudo e, quando ficar pronto, avisamos por e-mail e o resultado fica na sua área, para você conferir se o problema foi resolvido.`,
      ];
      const abertura = perfil === "pessoa-fisica"
        ? "Sabemos que lidar com a Receita no seu CPF tira o sono, e agora ele deixa de ser só seu: a gente assume daqui para frente."
        : "Sabemos que pendência de empresa atrapalha a rotina e o caixa, e agora ela deixa de ser só sua: a gente assume daqui para frente.";
      // Videochamada: não há documento a enviar nem prazo de serviço, só o dia, a hora e o link.
      const ehVideo = cob.servico_id === CONVERSA_ID;
      const { data: video } = ehVideo ? await admin.from("configuracoes").select("valor").eq("chave", CONFIG_VIDEO).maybeSingle() : { data: null };
      const quando = [cob.appt_date?.split("-").reverse().join("/"), cob.appt_time].filter(Boolean).join(" às ");
      const link = linkDeVideo(video?.valor);
      const mensagemVideo = `<p style="margin:0 0 14px;">Recebemos o seu pagamento e o seu horário está reservado.</p>
        <table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 16px;background:#FAF6F0;border-radius:16px;"><tr><td style="padding:14px 16px;">
          <div style="font-size:12px;color:#5E6A65;">${CONVERSA_NOME}</div>
          <div style="font-size:16px;font-weight:700;color:#0E3B30;">${quando} (horário de Brasília)</div>
          <div style="font-size:13px;color:#5E6A65;margin-top:2px;">30 minutos · Valor pago: ${valor}</div>
        </td></tr></table>
        <p style="margin:0 0 14px;">${link ? `No dia e na hora marcados, entre por este link: <a href="${link}" style="color:#0F6B56;font-weight:700;">${link}</a>. Funciona no celular e no computador.` : "O link da videochamada chega antes do horário, por e-mail ou WhatsApp. Funciona no celular e no computador."}</p>
        <p style="margin:0 0 14px;">Deixe à mão a carta da Receita ou os documentos do caso. Depois da chamada, você recebe os próximos passos por escrito. Nenhum serviço está incluído: se decidir contratar, ele é cobrado à parte.</p>
        <p style="margin:0;font-size:13.5px;color:#5E6A65;">Precisa remarcar? Avise com pelo menos 24 horas de antecedência, respondendo este e-mail ou pelo <a href="${linkWhatsApp("Olá! Preciso remarcar a minha videochamada com o contador.")}" style="color:#0F6B56;font-weight:700;">WhatsApp ${HEXX_WHATSAPP_VISIVEL}</a>.</p>`;
      const mensagem = ehVideo ? mensagemVideo : `<p style="margin:0 0 14px;"><strong>Que bom ter você com a gente!</strong> Obrigado por contratar o serviço <strong>${nomeServico}</strong>. Recebemos o seu pagamento e você está a um passo de resolver o seu problema.</p>
        <p style="margin:0 0 16px;">${abertura}</p>
        <table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 16px;background:#FAF6F0;border-radius:16px;"><tr><td style="padding:14px 16px;">
          <div style="font-size:12px;color:#5E6A65;">Seu pedido</div>
          <div style="font-size:16px;font-weight:700;color:#0E3B30;">${nomeServico}</div>
          <div style="font-size:13px;color:#5E6A65;margin-top:2px;">Valor pago: ${valor}</div>
        </td></tr></table>
        <p style="margin:0 0 6px;font-weight:700;color:#0E3B30;">Os próximos passos para resolvermos o seu caso</p>
        <ol style="margin:0 0 16px;padding-left:20px;">${proximos.map((t) => `<li style="margin-bottom:4px;">${t}</li>`).join("")}</ol>
        <p style="margin:0 0 6px;font-weight:700;color:#0E3B30;">Para a sua tranquilidade</p>
        <p style="margin:0;font-size:13.5px;color:#5E6A65;">A Olá, Contador é um serviço da <strong>HEXX Serviços Digitais Ltda</strong> (CNPJ 62.414.421/0001-16). O atendimento é feito por contadores com CRC ativo, e se não conseguirmos ajudar no seu caso, devolvemos o valor. Qualquer dúvida, é só responder este e-mail ou falar com a gente pelo <a href="${linkWhatsApp("Olá! Acabei de contratar um serviço na Olá, Contador e tenho uma dúvida.")}" style="color:#0F6B56;font-weight:700;">WhatsApp ${HEXX_WHATSAPP_VISIVEL}</a>.</p>`;
      void notify.notifyCliente(
        cliente,
        ehVideo ? "Videochamada marcada" : "Pagamento confirmado — recebemos seu pedido",
        mensagem,
        { channel: cob.canal_resultado || "email" }
      );
    }

    await alertarEquipe(
      admin,
      modoCobranca === "sem_agendamento"
        ? `Pagamento confirmado (Express): ${cliente ? cliente.name : cob.cliente_ref}`
        : `Pagamento confirmado (agendado): ${cliente ? cliente.name : cob.cliente_ref}`,
      [
        `${servico?.name || "Atendimento"} · ${new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format((cob.valor_cents || 0) / 100)}`,
        ...(modoCobranca === "sem_agendamento" ? [] : [`Horário: ${[cob.appt_date, cob.appt_time].filter(Boolean).join(" às ") || "—"}`]),
        ...(cob.servico_id === CONVERSA_ID ? ["Videochamada: confira se o cliente recebeu o link da sala"] : []),
        `WhatsApp: ${cliente?.phone || "—"}`,
        `E-mail: ${cliente?.email || "—"}`,
        ...(cliente && !cliente.endereco ? ["Endereço: ainda não informado (obrigatório no envio do caso)"] : []),
      ],
      { painel: false, whatsapp: false },
    );
    void notify.notifyAdminNovaSolicitacao({
      cliente: cliente ? cliente.name : cob.cliente_ref || "Cliente",
      servico: servico?.name || "Atendimento",
      valorCents: cob.valor_cents || 0,
    });

    // Emissão automática de nota fiscal de serviço, se o contador ativou em
    // Configurações → Integrações → Nota Fiscal (chave 'nota_fiscal_config').
    try {
      const { data: cfgRow } = await admin.from("configuracoes").select("valor").eq("chave", "nota_fiscal_config").maybeSingle();
      const nf = cfgRow?.valor as { ativo?: boolean; municipalServiceId?: string; municipalServiceName?: string; descricao?: string; observacoes?: string } | null;
      if (nf?.ativo && nf.municipalServiceId && cliente && !cliente.endereco) {
        await alertarEquipe(admin, `Nota fiscal aguardando endereço: ${cliente.name}`, [`Cobrança #${cob.id}: emitir quando o cliente informar o endereço.`], { clienteRef: cliente.id });
      } else if (nf?.ativo && nf.municipalServiceId) {
        const invoice = await asaas.createInvoice({
          payment: cob.asaas_payment_id || undefined,
          serviceDescription: nf.descricao || servico?.name || "Atendimento contábil",
          observations: nf.observacoes || "",
          municipalServiceId: nf.municipalServiceId,
          municipalServiceName: nf.municipalServiceName || servico?.name,
          value: (cob.valor_cents || 0) / 100,
        });
        await admin.from("cobrancas").update({ nota_fiscal_id: invoice.id, nota_fiscal_status: invoice.status }).eq("id", cob.id);
      }
    } catch (e) {
      console.error("emissão automática de nota fiscal falhou:", (e as Error).message);
    }
  }
  return { status: "paid", appointmentId };
}

// Espelha também eventos negativos do Asaas. A cobrança mantém o histórico e
// somente operações ainda abertas são canceladas; um relatório já entregue
// nunca é apagado por causa de estorno posterior.
export async function sincronizarCobrancaAsaas(admin: Admin, cob: Cobranca) {
  const payment = await asaas.getPayment(cob.asaas_payment_id || "");
  if (asaas.PAID_STATUSES.includes(payment.status)) return confirmCobranca(admin, cob);

  const mapa: Record<string, string> = {
    REFUNDED: "refunded",
    REFUND_REQUESTED: "refund_requested",
    REFUND_IN_PROGRESS: "refund_in_progress",
    PARTIALLY_REFUNDED: "partially_refunded",
    DELETED: "cancelled",
    OVERDUE: "overdue",
    CHARGEBACK_REQUESTED: "disputed",
    CHARGEBACK_DISPUTE: "disputed",
    AWAITING_CHARGEBACK_REVERSAL: "disputed",
    AWAITING_RISK_ANALYSIS: "pending",
  };
  const status = mapa[payment.status] || "pending";
  await admin.from("cobrancas").update({ status }).eq("id", cob.id);

  const problema: Record<string, string> = {
    overdue: "Pagamento vencido sem pagar",
    refunded: "Pagamento estornado",
    refund_requested: "Estorno pedido",
    partially_refunded: "Estorno parcial",
    cancelled: "Cobrança cancelada",
    disputed: "Pagamento contestado",
  };
  if (problema[status] && cob.status !== status) {
    const { data: cli } = await admin.from("clientes").select("name, phone, email").eq("id", cob.cliente_ref || "").maybeSingle();
    await alertarEquipe(admin, `${problema[status]}: ${cli?.name || cob.cliente_ref}`, [
      `Cobrança #${cob.id} · ${new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format((cob.valor_cents || 0) / 100)}`,
      `WhatsApp: ${cli?.phone || "—"}`,
      `E-mail: ${cli?.email || "—"}`,
    ], { clienteRef: cob.cliente_ref });
  }

  if (["refunded", "cancelled", "disputed"].includes(status)) {
    await admin.from("atendimentos_express").update({ status: "cancelado", updated_at: new Date().toISOString() }).eq("cobranca_id", cob.id).not("status", "in", "(concluido,cancelado,recusado)");
    if (cob.appointment_id) {
      await admin.from("agendamentos").update({ status: "cancelled" }).eq("id", cob.appointment_id).neq("status", "done");
    }
  }
  return { status, providerStatus: payment.status, appointmentId: cob.appointment_id || null };
}

// Login automático logo após o pagamento — sem esperar o cliente abrir o
// e-mail e clicar no link. `generateLink` não manda nada: só gera um token
// válido que o navegador troca por sessão na hora, via
// sb.auth.verifyOtp({ token_hash, type: 'magiclink' }). Chamar isto exige que
// quem pediu já provou ser o dono do pagamento (o poll_token da cobrança),
// nunca a partir de um id adivinhável.
// O checkout é público: qualquer pessoa pode comprar digitando o CPF/CNPJ de
// outra. Por isso o login automático só vale para conta que NASCEU com este
// pagamento. Quem já era cliente entra pelo link enviado ao e-mail cadastrado
// (enviarLinkDeAcesso) — senão pagar um serviço com o CPF alheio daria acesso
// à conta e aos documentos daquela pessoa.
export async function autoLoginSeContaNova(admin: Admin, cobrancaId: number, clienteRef: string) {
  const [{ data: cob }, { data: cliente }] = await Promise.all([
    admin.from("cobrancas").select("paid_at").eq("id", cobrancaId).maybeSingle(),
    admin.from("clientes").select("created_at").eq("id", clienteRef).maybeSingle(),
  ]);
  if (!cob?.paid_at || !cliente?.created_at) return null;
  // Folga de 2 min para diferença de relógio entre a aplicação e o banco.
  if (Date.parse(cliente.created_at) < Date.parse(cob.paid_at) - 120_000) return null;
  return gerarAutoLogin(admin, clienteRef);
}

export async function gerarAutoLogin(admin: Admin, clienteRef: string): Promise<{ email: string; tokenHash: string } | null> {
  try {
    const { data: cliente } = await admin.from("clientes").select("email, user_id").eq("id", clienteRef).maybeSingle();
    if (!cliente || !cliente.email) return null;
    const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: cliente.email });
    if (error || !data?.properties) {
      if (error) console.error("geração de login automático falhou:", error.message);
      return null;
    }
    // generateLink cria a conta de autenticação sozinho se, por algum motivo,
    // o createUser lá em cima (confirmCobranca) tiver falhado antes.
    if (data.user?.id && data.user.id !== cliente.user_id) {
      await admin.from("clientes").update({ user_id: data.user.id }).eq("id", clienteRef);
    }
    return { email: cliente.email, tokenHash: data.properties.hashed_token };
  } catch (e) {
    console.error("geração de login automático falhou:", (e as Error).message);
    return null;
  }
}
