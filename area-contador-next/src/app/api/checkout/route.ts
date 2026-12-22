import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import * as asaas from "@/lib/asaas";
import { validarCpfCnpj } from "@/lib/documento";
import { checarRateLimit, ipDe } from "@/lib/rateLimit";
import { registrarEventoFunil } from "@/lib/metricas";
import { registrarErro } from "@/lib/observability";
import { alertarEquipe } from "@/lib/alertas";
import { confirmCobranca, autoLoginSeContaNova } from "@/lib/pagamento";
import { CONVERSA_ID, horarioDeConversaValido } from "@/lib/conversa";
import { MAX_PARCELAS, precoDoPlanoParaServico, sobraPagavel, valorFinalCents } from "@/lib/preco";

export const runtime = "nodejs";

// POST /api/checkout — checkout público do site, sem login. O ID do cliente
// é o próprio CPF/CNPJ (só dígitos), mas o cliente só nasce quando o
// pagamento confirma (dentro de confirmCobranca, em src/lib/pagamento.ts) —
// nunca aqui. Até lá, os dados do formulário ficam guardados na própria
// cobrança (dados_cliente). Isso existe porque antes o cliente era gravado na
// hora: quem gerava o Pix e desistia (ou o Pix expirava) ficava para sempre
// como um cliente "pending" órfão, sem nenhuma cobrança paga atrás dele.

// Todo pedido novo avisa a equipe na hora (painel, e-mail e WhatsApp), mesmo
// antes de pagar: quem gerou um Pix e não pagou também precisa de retorno.
function linhasDoPedido(body: { name?: string; phone?: string; email?: string; date?: string; time?: string; summary?: string }, servicoNome: string, precoCents: number, forma: string, modo: string) {
  const valor = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(precoCents / 100);
  return [
    `${servicoNome} · ${valor} · ${forma}`,
    modo === "agendado" && body.date ? `Horário escolhido: ${body.date}${body.time ? " às " + body.time : ""}` : "Atendimento Express (sem horário)",
    `WhatsApp: ${body.phone || "—"}`,
    `E-mail: ${body.email || "—"}`,
    ...(body.summary ? [`Caso: ${String(body.summary).slice(0, 300)}`] : []),
  ];
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    slug?: string;
    name?: string;
    cpfCnpj?: string;
    email?: string;
    phone?: string;
    sexo?: string;
    cep?: string;
    endereco?: string;
    numero?: string;
    bairro?: string;
    cidade?: string;
    estado?: string;
    servicoId?: string;
    date?: string;
    time?: string;
    summary?: string;
    assunto?: string;
    modalidade?: string;
    metodoPagamento?: string;
    creditCard?: { holderName?: string; number?: string; expiryMonth?: string; expiryYear?: string; ccv?: string };
    installmentCount?: number;
    codigo?: string;
  } | null;
  if (!body?.name || !body.email || !body.phone || !body.servicoId) return NextResponse.json({ error: "invalid_params" }, { status: 400 });
  const { valido, digitos } = validarCpfCnpj(body.cpfCnpj);
  if (!valido) return NextResponse.json({ error: "cpf_cnpj_invalido" }, { status: 400 });
  if (!asaas.isConfigured()) return NextResponse.json({ error: "asaas_not_configured" }, { status: 503 });

  const admin = adminClient();
  if (!admin) return NextResponse.json({ error: "service_role_not_configured" }, { status: 503 });
  if (!(await checarRateLimit(admin, request, "signup-checkout"))) {
    return NextResponse.json({ error: "muitas_tentativas", detail: "Tente de novo em alguns minutos." }, { status: 429 });
  }

  const { data: servico } = await admin.from("servicos").select("*").eq("id", body.servicoId).single();
  if (!servico) return NextResponse.json({ error: "servico_not_found" }, { status: 404 });

  // Nunca confia no que o cliente manda pra decidir se usa o checkout
  // transparente — o toggle vem só do banco, igual ao que /api/checkout/config
  // devolve pro front-end decidir qual formulário mostrar.
  const { data: prefsRow } = await admin.from("configuracoes").select("valor").eq("chave", "painel_preferencias").maybeSingle();
  const cartaoTransparenteLigado = (prefsRow?.valor as Record<string, unknown> | null)?.checkoutCartaoTransparente === true;

  const cartao = body.metodoPagamento === "cartao";
  const modo = body.modalidade === "sem_agendamento" ? "sem_agendamento" : "agendado";
  const canal = "email";
  if (modo === "agendado" && (!body.date || !body.time)) return NextResponse.json({ error: "invalid_params" }, { status: 400 });
  // A conversa só é vendida com horário, em dia e hora oferecidos e ainda livres:
  // sem isto duas pessoas pagariam pelo mesmo horário.
  if (servico.id === CONVERSA_ID) {
    if (modo !== "agendado") return NextResponse.json({ error: "invalid_params" }, { status: 400 });
    const [{ data: bloqueio }, { count: marcados }, { count: aguardando }] = await Promise.all([
      admin.from("configuracoes").select("valor").eq("chave", "agenda_dias_bloqueados").maybeSingle(),
      admin.from("agendamentos").select("id", { count: "exact", head: true }).eq("date", body.date!).eq("time", body.time!).neq("status", "done"),
      admin.from("cobrancas").select("id", { count: "exact", head: true }).eq("servico_id", CONVERSA_ID).eq("status", "pending").eq("appt_date", body.date!).eq("appt_time", body.time!).neq("cliente_ref", digitos).gte("created_at", new Date(Date.now() - 30 * 60000).toISOString()),
    ]);
    const bloqueados = Array.isArray(bloqueio?.valor) ? (bloqueio.valor as string[]) : [];
    if (!horarioDeConversaValido(body.date!, body.time!, bloqueados) || marcados || aguardando) return NextResponse.json({ error: "horario_indisponivel" }, { status: 409 });
  }
  // Atendimento com horário reserva uma conversa ao vivo de até 30min com o
  // contador — por isso custa mais que o Express (sem reunião). Cai pro
  // price_cents se o serviço não tiver preço diferenciado cadastrado.
  const precos = precoDoPlanoParaServico(servico, typeof body.slug === "string" ? body.slug : null);
  const precoBaseCents = modo === "agendado" ? (precos.price_agendado_cents ?? precos.price_cents) : precos.price_cents;

  // Código de crédito menor que o preço vale como desconto. (Quando cobre tudo,
  // a tela usa /api/checkout/redeem, sem pagamento.) O valor vem só do banco.
  const codigo = String(body.codigo || "").trim().toUpperCase();
  let codigoCents = 0;
  if (codigo) {
    const { data: credito } = await admin.from("creditos").select("*").eq("codigo", codigo).maybeSingle();
    if (!credito) return NextResponse.json({ error: "credito_not_found" }, { status: 404 });
    if (credito.status !== "ativo") return NextResponse.json({ error: "credito_indisponivel" }, { status: 410 });
    if (credito.expira_em && new Date(credito.expira_em) <= new Date()) return NextResponse.json({ error: "credito_expirado" }, { status: 410 });
    if (credito.valor_cents >= precoBaseCents) return NextResponse.json({ error: "invalid_params" }, { status: 400 });
    if (!sobraPagavel(precoBaseCents, credito.valor_cents)) return NextResponse.json({ error: "codigo_abaixo_minimo" }, { status: 400 });
    // O código só é baixado quando o pagamento confirma; até lá, um pagamento
    // em aberto de outra pessoa o segura por 24 horas.
    const { count } = await admin
      .from("cobrancas")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending")
      .eq("dados_cliente->>codigo_desconto", codigo)
      .neq("cliente_ref", digitos)
      .gte("created_at", new Date(Date.now() - 86400000).toISOString());
    if (count) return NextResponse.json({ error: "codigo_em_uso" }, { status: 409 });
    codigoCents = credito.valor_cents;
  }
  const precoCents = valorFinalCents(precoBaseCents, codigoCents, !cartao);
  const parcelas = cartao ? Math.min(MAX_PARCELAS, Math.max(1, Math.trunc(Number(body.installmentCount)) || 1)) : 1;
  const formaCartao = parcelas > 1 ? `cartão em ${parcelas}x` : "cartão";
  const observacoes = codigo ? [`Código de desconto: ${codigo}`] : [];

  try {
    const clientId = digitos;
    // Endereço vai pro cadastro do customer no Asaas — é o dado do TOMADOR
    // exigido pela prefeitura na hora de emitir a nota fiscal de serviço.
    const customerId = await asaas.createCustomer({
      name: body.name,
      cpfCnpj: digitos,
      email: body.email,
      postalCode: body.cep,
      address: body.endereco,
      addressNumber: body.numero,
      province: body.bairro,
    });
    const descricao = `${servico.name} — ${body.name}${cartao ? "" : " (5% Pix)"}${codigo ? ` (código ${codigo})` : ""}`;
    const dadosCliente = {
      name: body.name,
      email: body.email,
      phone: body.phone,
      sexo: body.sexo || null,
      cep: body.cep || null,
      endereco: body.endereco || null,
      numero: body.numero || null,
      bairro: body.bairro || null,
      cidade: body.cidade || null,
      estado: body.estado || null,
      assunto: body.assunto || null,
      slug: typeof body.slug === "string" ? body.slug.slice(0, 160) : null,
      summary: body.summary || null,
      modalidade: modo,
      canal_resultado: canal,
      codigo_desconto: codigo || null,
    };
    // Segredo opaco que só este navegador recebe — sem ele, /api/checkout/status
    // seria adivinhável (id sequencial) e daria pra consultar, ou herdar o
    // login automático de, o pagamento de outra pessoa.
    const pollToken = crypto.randomUUID();

    if (cartao && cartaoTransparenteLigado && body.creditCard?.number) {
      // Checkout transparente: autoriza na hora, sem invoiceUrl. O cartão
      // passa por aqui só de forma transiente — não entra em nenhum insert,
      // log ou registrarErro deste bloco.
      const cc = body.creditCard;
      if (!cc.number || !cc.holderName || !cc.expiryMonth || !cc.expiryYear || !cc.ccv) return NextResponse.json({ error: "invalid_params" }, { status: 400 });
      const payment = await asaas.createDirectCardPayment({
        customerId,
        value: precoCents / 100,
        description: descricao,
        remoteIp: ipDe(request),
        creditCard: { holderName: cc.holderName, number: cc.number, expiryMonth: cc.expiryMonth, expiryYear: cc.expiryYear, ccv: cc.ccv },
        creditCardHolderInfo: {
          name: body.name,
          email: body.email,
          cpfCnpj: digitos,
          postalCode: (body.cep || "").replace(/\D/g, ""),
          addressNumber: body.numero || "S/N",
          phone: body.phone,
        },
        installmentCount: parcelas > 1 ? parcelas : undefined,
      });
      const { data: cob, error } = await admin
        .from("cobrancas")
        .insert({
          cliente_ref: clientId,
          servico_id: body.servicoId,
          asaas_customer_id: customerId,
          asaas_payment_id: payment.id,
          valor_cents: precoCents,
          valor_original_cents: precoBaseCents,
          desconto_cents: precoBaseCents - precoCents,
          desconto_tipo: codigo ? "codigo_desconto" : null,
          origem: "checkout_publico",
          status: "pending",
          billing_type: "CREDIT_CARD",
          appt_date: modo === "agendado" ? body.date : null,
          appt_time: modo === "agendado" ? body.time : null,
          dados_cliente: dadosCliente as never,
          poll_token: pollToken,
          modalidade: modo,
          canal_resultado: canal,
        })
        .select()
        .single();
      if (error) throw error;
      await registrarEventoFunil(admin, "cobranca_criada", { cobrancaId: cob.id, clienteRef: clientId, servicoId: body.servicoId, origem: "checkout_publico", metadata: { metodo: "cartao_transparente" } });

      // createDirectCardPayment autoriza de forma síncrona — confirmCobranca
      // confere de verdade com asaas.getPayment antes de liberar (nunca
      // confia só na resposta imediata), e faz todo o resto que o webhook
      // faria: cria o cliente, dispara Express/agendamento, notifica.
      const resultado = await confirmCobranca(admin, cob);
      if (resultado.status !== "paid") {
        await alertarEquipe(admin, `Cartão recusado: ${body.name}`, [...linhasDoPedido(body, servico.name, precoCents, formaCartao, modo), ...observacoes], { clienteRef: clientId });
        return NextResponse.json({ error: "cartao_recusado", detail: "O pagamento não foi autorizado pela operadora do cartão." }, { status: 402 });
      }
      const autoLogin = await autoLoginSeContaNova(admin, cob.id, clientId);
      return NextResponse.json({
        clientId,
        cobrancaId: cob.id,
        servico: { id: servico.id, name: servico.name },
        valor: precoCents / 100,
        metodoPagamento: "cartao",
        status: "paid",
        autoLogin,
      });
    }

    if (cartao) {
      // Sem formulário de cartão aqui: o cliente completa em `invoiceUrl`, a
      // página segura do próprio Asaas — nosso servidor nunca vê o cartão.
      const payment = await asaas.createCardPayment({ customerId, value: precoCents / 100, description: descricao, installmentCount: parcelas > 1 ? parcelas : undefined });
      const { data: cob, error } = await admin
        .from("cobrancas")
        .insert({
          cliente_ref: clientId,
          servico_id: body.servicoId,
          asaas_customer_id: customerId,
          asaas_payment_id: payment.id,
          valor_cents: precoCents,
          valor_original_cents: precoBaseCents,
          desconto_cents: precoBaseCents - precoCents,
          desconto_tipo: codigo ? "codigo_desconto" : null,
          origem: "checkout_publico",
          status: "pending",
          billing_type: "CREDIT_CARD",
          invoice_url: payment.invoiceUrl,
          appt_date: modo === "agendado" ? body.date : null,
          appt_time: modo === "agendado" ? body.time : null,
          dados_cliente: dadosCliente as never,
          poll_token: pollToken,
          modalidade: modo,
          canal_resultado: canal,
        })
        .select()
        .single();
      if (error) throw error;
      await registrarEventoFunil(admin, "cobranca_criada", { cobrancaId: cob.id, clienteRef: clientId, servicoId: body.servicoId, origem: "checkout_publico", metadata: { metodo: "cartao" } });
      await alertarEquipe(admin, `Pedido novo, aguardando pagamento: ${body.name}`, [...linhasDoPedido(body, servico.name, precoCents, formaCartao, modo), ...observacoes], { clienteRef: clientId });
      return NextResponse.json({
        clientId,
        cobrancaId: cob.id,
        pollToken,
        servico: { id: servico.id, name: servico.name },
        valor: precoCents / 100,
        metodoPagamento: "cartao",
        invoiceUrl: payment.invoiceUrl,
        status: "pending",
      });
    }

    const payment = await asaas.createPixPayment({ customerId, value: precoCents / 100, description: descricao });
    const qr = await asaas.getPixQrCode(payment.id);
    const { data: cob, error } = await admin
      .from("cobrancas")
      .insert({
        cliente_ref: clientId,
        servico_id: body.servicoId,
        asaas_customer_id: customerId,
        asaas_payment_id: payment.id,
        valor_cents: precoCents,
        valor_original_cents: precoBaseCents,
        desconto_cents: precoBaseCents - precoCents,
        desconto_tipo: codigo ? "codigo_desconto" : "pix_5",
        origem: "checkout_publico",
        status: "pending",
        billing_type: "PIX",
        pix_payload: qr.payload,
        pix_image: qr.encodedImage,
        invoice_url: payment.invoiceUrl,
        appt_date: modo === "agendado" ? body.date : null,
        appt_time: modo === "agendado" ? body.time : null,
        dados_cliente: dadosCliente as never,
        poll_token: pollToken,
        modalidade: modo,
        canal_resultado: canal,
      })
      .select()
      .single();
    if (error) throw error;
    await registrarEventoFunil(admin, "cobranca_criada", { cobrancaId: cob.id, clienteRef: clientId, servicoId: body.servicoId, origem: "checkout_publico", metadata: { metodo: "pix" } });
    await alertarEquipe(admin, `Pedido novo, aguardando pagamento: ${body.name}`, [...linhasDoPedido(body, servico.name, precoCents, "Pix", modo), ...observacoes], { clienteRef: clientId });

    return NextResponse.json({
      clientId,
      cobrancaId: cob.id,
      pollToken,
      servico: { id: servico.id, name: servico.name },
      valor: precoCents / 100,
      valorOriginal: precoBaseCents / 100,
      metodoPagamento: "pix",
      pixPayload: qr.payload,
      pixImage: qr.encodedImage,
      invoiceUrl: payment.invoiceUrl,
      status: "pending",
    });
  } catch (e) {
    const err = e as { code?: string; message: string; status?: number; body?: { errors?: Array<{ description?: string }> } };
    if (err.code === "asaas_not_configured") return NextResponse.json({ error: "asaas_not_configured" }, { status: 503 });
    // Recusa de cartão no checkout transparente (a autorização acontece na
    // hora — sem invoiceUrl, sem segunda chance de "tentar de novo lá fora").
    if (cartao && body?.creditCard?.number && err.status === 400) {
      await alertarEquipe(admin, `Cartão recusado: ${body.name}`, [`WhatsApp: ${body.phone}`, `E-mail: ${body.email}`, (err.body?.errors?.[0]?.description || err.message).slice(0, 200)]);
      return NextResponse.json({ error: "cartao_recusado", detail: err.body?.errors?.[0]?.description || err.message }, { status: 402 });
    }
    await registrarErro(admin, {
      origem: "signup_checkout",
      codigo: err.code || "checkout_error",
      mensagem: err.message,
      rota: "/api/checkout",
      severidade: "critico",
      contexto: { servicoId: body?.servicoId, modalidade: modo, metodoPagamento: body?.metodoPagamento },
    });
    // Quem tentou comprar e esbarrou num erro nosso não pode se perder: vira
    // contato para retorno e a equipe é avisada na hora.
    const { error: erroContato } = await admin.from("leads_empresariais" as never).insert({
      nome: String(body.name).slice(0, 120),
      email: String(body.email).slice(0, 180),
      telefone: String(body.phone).slice(0, 40),
      servico_slug: String(body.servicoId).slice(0, 160),
      mensagem: `Tentou comprar e o pagamento deu erro: ${err.message}`.slice(0, 2000),
    } as never);
    await alertarEquipe(admin, `PAGAMENTO FALHOU: ${body.name}`, [`WhatsApp: ${body.phone}`, `E-mail: ${body.email}`, err.message.slice(0, 200)]);
    return NextResponse.json({ error: "asaas_error", detail: err.message, contatoAnotado: !erroContato }, { status: 502 });
  }
}
