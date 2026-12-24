import { createHmac, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { nomeDoPlano } from "@/lib/planos";
import { protocoloAtendimento } from "@/lib/protocolo";
import { SERVICOS, getServicoBySlug } from "@/lib/servicos";
import * as asaas from "@/lib/asaas";
import { assuntoDoServico } from "@/lib/cobertura";
import { validarCpfCnpj } from "@/lib/documento";
import { registrarEventoFunil } from "@/lib/metricas";
import { planoDoServico } from "@/lib/pedidoDoServico";
import { MAX_PARCELAS, MINIMO_COBRANCA_CENTS } from "@/lib/preco";
import { CATALOGO_PADRAO, acharAssunto, mesclarCatalogoServicos, type TriagemAssunto } from "@/lib/triagemCatalogo";

// A PORTA DA HEXX (24/12/2026): a área do contador da Hexx consulta o Olá por
// aqui, só com a chave combinada (HEXX_CHAVE, cabeçalho
// x-hexx-chave), e nada é copiado para lá: a Hexx pergunta na hora. A única
// coisa que ela cria aqui é uma cobrança (cobrarPelaHexx), no clique da equipe.
//
// O id do cliente no banco é o CPF/CNPJ. Para ele não ir parar em endereço de
// página nem em registro de acesso, a Hexx recebe uma `ref` opaca no lugar.
// Nada do cofre gov.br, das chaves do sistema ou das consultas à Receita sai
// por esta porta.

type Banco = SupabaseClient<Database>;

/** Aceita a chamada só com a chave certa. Sem a chave configurada, a porta fica fechada. */
export function chaveDaHexxConfere(request: Request): boolean {
  const esperada = process.env.HEXX_CHAVE || "";
  const recebida = request.headers.get("x-hexx-chave") || "";
  if (esperada.length < 32 || !recebida) return false;
  const a = Buffer.from(recebida);
  const b = Buffer.from(esperada);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function refDoCliente(id: string): string {
  return createHmac("sha256", process.env.HEXX_CHAVE || "").update(`cliente:${id}`).digest("hex").slice(0, 24);
}

function semHtml(html: string | null): string | null {
  if (!html) return null;
  const texto = html
    .replace(/<(br|\/p|\/div|\/li)\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return texto || null;
}

/** O painel guarda tarefas antigas com a sigla "SLA"; quem lê vê "Prazo" (igual ao Início do painel). */
const textoDaTarefa = (t: string | null) => (t || "").replace(/\bSLA\b/gi, "Prazo");

/** Cada consulta que falhar vira erro da resposta: a Hexx nunca mostra zero no lugar de "não consegui ler". */
function dados<T>(r: { data: T | null; error: { message: string } | null }, nome: string): T {
  if (r.error || r.data === null) throw new Error(`${nome}: ${r.error?.message ?? "sem resposta"}`);
  return r.data;
}

async function nomes(admin: Banco) {
  const [servicos, config] = await Promise.all([
    admin.from("servicos").select("id,name"),
    admin.from("configuracoes").select("valor").eq("chave", "triagem_assuntos").maybeSingle(),
  ]);
  const planos = new Map(dados(servicos, "servicos").map((s) => [s.id, nomeDoPlano(s.name)]));
  const salvo = config.data?.valor;
  const catalogo = mesclarCatalogoServicos(Array.isArray(salvo) && salvo.length ? (salvo as unknown as TriagemAssunto[]) : CATALOGO_PADRAO);
  return {
    plano: (id: string | null) => (id ? planos.get(id) ?? id : null),
    assunto: (id: string | null) => (id ? (acharAssunto(catalogo, id) ?? acharAssunto(CATALOGO_PADRAO, id))?.titulo ?? id : null),
  };
}

const EXPRESS = "id,cliente_ref,assunto,servico_id,cobranca_id,status,contratado_em,iniciado_em,prazo_conclusao_em,concluido_em,recusado_em,motivo_recusa,responsavel_nome";
const COBRANCA = "id,cliente_ref,servico_id,status,billing_type,valor_cents,desconto_cents,created_at,paid_at,invoice_url,origem";

type Nomes = Awaited<ReturnType<typeof nomes>>;
type LinhaExpress = Pick<Database["public"]["Tables"]["atendimentos_express"]["Row"], "id" | "assunto" | "servico_id" | "status" | "contratado_em" | "prazo_conclusao_em" | "concluido_em" | "recusado_em" | "motivo_recusa" | "responsavel_nome">;
type LinhaCobranca = Pick<Database["public"]["Tables"]["cobrancas"]["Row"], "id" | "servico_id" | "status" | "billing_type" | "valor_cents" | "desconto_cents" | "created_at" | "paid_at" | "invoice_url" | "origem">;

const atendimento = (n: Nomes, a: LinhaExpress) => ({
  id: a.id,
  protocolo: protocoloAtendimento("express", a.id),
  assunto: n.assunto(a.assunto) ?? "Atendimento",
  tema: a.assunto,
  plano: n.plano(a.servico_id),
  status: a.status,
  contratadoEm: a.contratado_em,
  prazoEm: a.prazo_conclusao_em,
  concluidoEm: a.concluido_em,
  recusadoEm: a.recusado_em,
  motivoDaRecusa: a.motivo_recusa,
  responsavel: a.responsavel_nome,
});

const cobranca = (n: Nomes, c: LinhaCobranca) => ({
  id: c.id,
  plano: n.plano(c.servico_id) ?? "Serviço",
  status: c.status ?? "pending",
  // CREDITO = código de crédito: libera o serviço, mas não entra dinheiro.
  forma: c.billing_type,
  valor: c.valor_cents ?? 0,
  desconto: c.desconto_cents ?? 0,
  criadaEm: c.created_at,
  pagaEm: c.paid_at,
  link: c.invoice_url,
});

/** Tudo o que a aba do Olá mostra em listas, numa consulta só. */
export async function painelParaHexx(admin: Banco) {
  const desde = new Date(Date.now() - 400 * 86_400_000).toISOString();
  const [n, rClientes, rExpress, rAgenda, rCobrancas, rTriagens, rTarefas, rContatos, rNaoLidas, rCaixa, rParcelamentos] = await Promise.all([
    nomes(admin),
    admin.from("clientes").select("id,name,email,phone,status,recorrente,recorrente_tipo,created_at,arquivado_em,ultimo_atendimento_finalizado_em").order("created_at", { ascending: false }).limit(1000),
    admin.from("atendimentos_express").select(EXPRESS).gte("contratado_em", desde).order("contratado_em", { ascending: false }).limit(1000),
    admin.from("agendamentos").select("id,cliente_ref,client_name,tax_type,date,time,status,recusado_em").gte("created_at", desde).order("date", { ascending: true }).limit(1000),
    admin.from("cobrancas").select(COBRANCA).gte("created_at", desde).order("created_at", { ascending: false }).limit(1000),
    admin.from("triagens").select("cliente_ref,cobranca_id,status,enviada_at").order("created_at", { ascending: false }).limit(1000),
    admin.from("tarefas").select("id,texto,data_final,cliente_ref,caso_ref,created_at").eq("excluida", false).eq("feita", false).order("data_final", { ascending: true, nullsFirst: false }).limit(300),
    admin.from("leads_empresariais").select("id,nome,email,telefone,empresa,mensagem,servico_slug,status,created_at,respondido_em").order("created_at", { ascending: false }).limit(500),
    admin.from("mensagens").select("cliente_id,canal,created_at").eq("sender", "client").is("read_at", null).limit(1000),
    admin.from("caixa_postal").select("cliente_ref,created_at").eq("remetente", "cliente").eq("lida", false).limit(1000),
    admin.from("parcelamentos_manuais").select("id,cliente_ref,orgao,tributo,descricao,numero_parcelas,parcelas_pagas,valor_parcela_cents,dia_vencimento,status").eq("status", "ativo").order("created_at", { ascending: false }).limit(300),
  ]);

  const clientes = dados(rClientes, "clientes");
  const nomeDe = new Map(clientes.map((c) => [c.id, c.name]));
  const quem = (id: string | null, reserva?: string | null) => (id ? { ref: refDoCliente(id), nome: nomeDe.get(id) ?? reserva ?? "Cliente sem cadastro" } : { ref: null, nome: reserva ?? "Sem cliente" });
  // O relato (triagem) é o que diz se o cliente já fez a parte dele.
  const triagens = dados(rTriagens, "triagens");
  const relatoDa = (cobrancaId: number, cliente: string) => triagens.find((t) => t.cobranca_id === cobrancaId) ?? triagens.find((t) => t.cliente_ref === cliente && t.cobranca_id === null);

  const naoLidas = new Map<string, { total: number; ultimaEm: string | null }>();
  const contar = (id: string, em: string | null) => {
    const atual = naoLidas.get(id) ?? { total: 0, ultimaEm: null };
    naoLidas.set(id, { total: atual.total + 1, ultimaEm: !atual.ultimaEm || (em && em > atual.ultimaEm) ? em : atual.ultimaEm });
  };
  dados(rNaoLidas, "mensagens").forEach((m) => contar(m.cliente_id, m.created_at));
  dados(rCaixa, "caixa_postal").forEach((m) => contar(m.cliente_ref, m.created_at));

  return {
    geradoEm: new Date().toISOString(),
    atendimentos: dados(rExpress, "atendimentos").map((a) => {
      const relato = relatoDa(a.cobranca_id, a.cliente_ref);
      return { ...atendimento(n, a), cliente: quem(a.cliente_ref), relatoEnviadoEm: relato?.enviada_at ?? null };
    }),
    agenda: dados(rAgenda, "agendamentos").map((a) => ({ id: a.id, protocolo: protocoloAtendimento("agendado", a.id), cliente: quem(a.cliente_ref, a.client_name), assunto: a.tax_type ?? "Reunião", dia: a.date, hora: a.time, status: a.status ?? "pending", recusadoEm: a.recusado_em })),
    cobrancas: dados(rCobrancas, "cobrancas").map((c) => ({ ...cobranca(n, c), cliente: quem(c.cliente_ref) })),
    tarefas: dados(rTarefas, "tarefas").map((t) => ({ id: t.id, texto: textoDaTarefa(t.texto), prazo: t.data_final, caso: t.caso_ref, cliente: t.cliente_ref ? quem(t.cliente_ref) : null })),
    contatos: dados(rContatos, "contatos").map((l) => ({ id: l.id, nome: l.nome, email: l.email, telefone: l.telefone, empresa: l.empresa, mensagem: l.mensagem, origem: l.servico_slug, servico: getServicoBySlug(l.servico_slug ?? "")?.shortTitle ?? null, status: l.status, criadoEm: l.created_at, respondidoEm: l.respondido_em })),
    mensagens: [...naoLidas].map(([id, v]) => ({ cliente: quem(id), ...v })),
    parcelamentos: dados(rParcelamentos, "parcelamentos").map((p) => ({ id: p.id, cliente: quem(p.cliente_ref), nome: p.tributo || p.descricao || p.orgao, orgao: p.orgao, parcelas: p.numero_parcelas, pagas: p.parcelas_pagas, valorDaParcela: p.valor_parcela_cents, dia: p.dia_vencimento })),
    clientes: clientes.map((c) => ({ ref: refDoCliente(c.id), nome: c.name, email: c.email, telefone: c.phone, status: c.status, recorrente: c.recorrente ? c.recorrente_tipo || "Recorrente" : null, desde: c.created_at, arquivadoEm: c.arquivado_em, ultimoAtendimentoEm: c.ultimo_atendimento_finalizado_em })),
  };
}

/** A ficha de um cliente. `null` = não existe cliente com essa ref. */
export async function fichaParaHexx(admin: Banco, ref: string) {
  if (!/^[0-9a-f]{24}$/.test(ref)) return null;
  // A ref não se desfaz: acha o cliente recalculando a de cada um.
  let id: string | null = null;
  for (let de = 0; !id; de += 1000) {
    const pagina = dados(await admin.from("clientes").select("id").order("id").range(de, de + 999), "clientes");
    id = pagina.find((c) => refDoCliente(c.id) === ref)?.id ?? null;
    if (pagina.length < 1000) break;
  }
  if (!id) return null;

  const [n, rCliente, rExpress, rAgenda, rCobrancas, rTriagens, rDocumentos, rRelatorios, rMensagens, rCaixa, rTarefas] = await Promise.all([
    nomes(admin),
    admin.from("clientes").select("name,cpf,email,phone,cidade,estado,status,regime_tributario,recorrente,recorrente_tipo,created_at,arquivado_em,notas,observacoes").eq("id", id).single(),
    admin.from("atendimentos_express").select(EXPRESS).eq("cliente_ref", id).order("contratado_em", { ascending: false }).limit(100),
    admin.from("agendamentos").select("id,tax_type,date,time,status").eq("cliente_ref", id).order("date", { ascending: false }).limit(100),
    admin.from("cobrancas").select(COBRANCA).eq("cliente_ref", id).order("created_at", { ascending: false }).limit(200),
    admin.from("triagens").select("id,assunto,descricao,status,enviada_at,created_at").eq("cliente_ref", id).order("created_at", { ascending: false }).limit(50),
    admin.from("documentos").select("id,file_name,uploaded_by,created_at,checklist_item,size_bytes").eq("cliente_ref", id).order("created_at", { ascending: false }).limit(300),
    admin.from("relatorios").select("id,titulo,tipo_relatorio,status,entregue_em,created_at").eq("cliente_ref", id).order("created_at", { ascending: false }).limit(100),
    admin.from("mensagens").select("id,sender,text,type,doc_name,transcricao,canal,created_at,read_at").eq("cliente_id", id).order("seq", { ascending: false }).limit(100),
    admin.from("caixa_postal").select("id,assunto,mensagem,remetente,lida,created_at").eq("cliente_ref", id).order("created_at", { ascending: false }).limit(100),
    admin.from("tarefas").select("id,texto,data_final").eq("cliente_ref", id).eq("excluida", false).eq("feita", false).order("data_final", { ascending: true, nullsFirst: false }).limit(50),
  ]);

  const c = dados(rCliente, "cliente");
  return {
    geradoEm: new Date().toISOString(),
    cliente: { ref, nome: c.name, documento: c.cpf, email: c.email, telefone: c.phone, cidade: [c.cidade, c.estado].filter(Boolean).join(" / ") || null, status: c.status, regime: c.regime_tributario, recorrente: c.recorrente ? c.recorrente_tipo || "Recorrente" : null, desde: c.created_at, arquivadoEm: c.arquivado_em, notas: semHtml(c.notas), observacoes: c.observacoes },
    atendimentos: dados(rExpress, "atendimentos").map((a) => atendimento(n, a)),
    agenda: dados(rAgenda, "agendamentos").map((a) => ({ id: a.id, protocolo: protocoloAtendimento("agendado", a.id), assunto: a.tax_type ?? "Reunião", dia: a.date, hora: a.time, status: a.status ?? "pending" })),
    cobrancas: dados(rCobrancas, "cobrancas").map((x) => cobranca(n, x)),
    relatos: dados(rTriagens, "triagens").map((t) => ({ id: t.id, assunto: n.assunto(t.assunto) ?? "Sem assunto", texto: t.descricao, status: t.status, enviadoEm: t.enviada_at, criadoEm: t.created_at })),
    documentos: dados(rDocumentos, "documentos").map((d) => ({ id: d.id, nome: d.file_name, item: d.checklist_item, deQuem: d.uploaded_by, em: d.created_at, bytes: d.size_bytes })),
    entregas: dados(rRelatorios, "relatorios").map((r) => ({ id: r.id, titulo: r.titulo || "Relatório", tipo: r.tipo_relatorio, status: r.status, entregueEm: r.entregue_em, criadoEm: r.created_at })),
    // Os recados automáticos do chat ("system") não são conversa.
    mensagens: [
      ...dados(rMensagens, "mensagens").filter((m) => m.sender !== "system").map((m) => ({ id: `m${m.id}`, doCliente: m.sender === "client", texto: m.text || m.transcricao || m.doc_name || (m.type === "audio" ? "Áudio" : "Arquivo"), canal: m.canal === "whatsapp" ? "WhatsApp" : "Chat", em: m.created_at, lida: Boolean(m.read_at) })),
      ...dados(rCaixa, "caixa_postal").map((m) => ({ id: `c${m.id}`, doCliente: m.remetente === "cliente", texto: [m.assunto, m.mensagem].filter(Boolean).join("\n"), canal: "Mensagens", em: m.created_at as string | null, lida: m.lida })),
    ].sort((a, b) => (b.em ?? "").localeCompare(a.em ?? "")).slice(0, 100),
    tarefas: dados(rTarefas, "tarefas").map((t) => ({ id: t.id, texto: textoDaTarefa(t.texto), prazo: t.data_final })),
  };
}

/** O catálogo do site, para a equipe mandar o link de contratação de dentro da conversa. */
export function servicosParaHexx() {
  return SERVICOS.map((s) => ({ slug: s.slug, nome: s.shortTitle, categoria: s.category, preco: s.priceCents, prazo: s.prazo, link: `https://www.olacontador.com.br/checkout?servico=${s.slug}`, pagina: `https://www.olacontador.com.br/servicos/${s.slug}` }));
}

const digitos = (v: unknown) => String(v ?? "").replace(/\D/g, "");
/** DDD + os 8 últimos números: o mesmo celular com ou sem o 55 e o nono dígito. */
export function mesmoTelefone(a: unknown, b: unknown): boolean {
  const chave = (v: unknown) => {
    const n = digitos(v).replace(/^55(?=\d{10,11}$)/, "");
    return n.length === 10 || n.length === 11 ? n.slice(0, 2) + n.slice(-8) : null;
  };
  const x = chave(a);
  return x !== null && x === chave(b);
}

/**
 * Quem é, no Olá, a pessoa da conversa: acha pelo CPF/CNPJ, e-mail ou telefone,
 * no cadastro e nas cobranças (quem ainda não pagou não tem cadastro).
 */
export async function pessoaParaHexx(admin: Banco, busca: { telefone?: string; email?: string; documento?: string }) {
  const email = String(busca.email ?? "").trim().toLowerCase();
  const doc = digitos(busca.documento);
  const [n, rClientes, rCobrancas] = await Promise.all([
    nomes(admin),
    admin.from("clientes").select("id,name,email,phone").order("created_at", { ascending: false }).limit(1000),
    admin.from("cobrancas").select(`${COBRANCA},dados_cliente`).gte("created_at", new Date(Date.now() - 400 * 86_400_000).toISOString()).order("created_at", { ascending: false }).limit(1000),
  ]);
  const casa = (d: { id?: string | null; email?: string | null; phone?: string | null }) =>
    (doc.length >= 11 && d.id === doc) || (email.length > 4 && (d.email ?? "").trim().toLowerCase() === email) || mesmoTelefone(d.phone, busca.telefone);
  const cliente = dados(rClientes, "clientes").find(casa) ?? null;
  const cobrancas = dados(rCobrancas, "cobrancas").filter((c) => {
    if (cliente && c.cliente_ref === cliente.id) return true;
    const d = (c.dados_cliente ?? {}) as { email?: string; phone?: string };
    return casa({ id: c.cliente_ref, email: d.email, phone: d.phone });
  });
  const rExpress = cliente ? await admin.from("atendimentos_express").select(EXPRESS).eq("cliente_ref", cliente.id).order("contratado_em", { ascending: false }).limit(20) : null;
  return {
    cliente: cliente ? { ref: refDoCliente(cliente.id), nome: cliente.name } : null,
    atendimentos: rExpress ? dados(rExpress, "atendimentos").map((a) => atendimento(n, a)) : [],
    cobrancas: cobrancas.slice(0, 20).map((c) => cobranca(n, c)),
  };
}

export type PedidoDeCobranca = { slug?: unknown; valor?: unknown; forma?: unknown; parcelas?: unknown; nome?: unknown; documento?: unknown; email?: unknown; telefone?: unknown };
export type CobrancaCriada = { ok: true; id: number; valor: number; forma: "pix" | "cartao"; parcelas: number; pix: string | null; link: string | null; repetida: boolean };

/**
 * Cobrança com o valor combinado na conversa. Grava os mesmos dados do checkout
 * do site, então, quando o pagamento cai, o resto acontece igual: cadastro,
 * caso aberto e acesso à área do cliente.
 */
export async function cobrarPelaHexx(admin: Banco, p: PedidoDeCobranca): Promise<CobrancaCriada | { ok: false; erro: string }> {
  const servico = getServicoBySlug(String(p.slug ?? ""));
  if (!servico) return { ok: false, erro: "Escolha o serviço." };
  const forma = p.forma === "cartao" ? "cartao" : p.forma === "pix" ? "pix" : null;
  if (!forma) return { ok: false, erro: "Escolha Pix ou cartão." };
  const valor = Number(p.valor);
  if (!Number.isInteger(valor) || valor < MINIMO_COBRANCA_CENTS) return { ok: false, erro: "O valor mínimo é R$ 15,00." };
  if (valor > 2_000_000) return { ok: false, erro: "Confira o valor: passa de R$ 20.000,00." };
  const nome = String(p.nome ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  if (nome.length < 3 || !nome.includes(" ")) return { ok: false, erro: "Informe o nome completo da pessoa." };
  const doc = validarCpfCnpj(p.documento);
  if (!doc.valido) return { ok: false, erro: "Confira o CPF ou CNPJ: o número não é válido." };
  const email = String(p.email ?? "").trim().toLowerCase().slice(0, 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, erro: "Informe o e-mail: é por ele que a pessoa recebe o acesso." };
  const telefone = digitos(p.telefone).replace(/^55(?=\d{10,11}$)/, "");
  if (telefone.length < 10) return { ok: false, erro: "Informe o WhatsApp com DDD." };
  const parcelas = forma === "cartao" ? Math.min(MAX_PARCELAS, Math.max(1, Math.trunc(Number(p.parcelas)) || 1)) : 1;
  if (!asaas.isConfigured()) return { ok: false, erro: "Os pagamentos do Olá estão indisponíveis agora." };

  const plano = await admin.from("servicos").select("id,name").eq("id", planoDoServico(servico.serviceParam)).maybeSingle();
  if (plano.error || !plano.data) return { ok: false, erro: "Este serviço está sem plano de cobrança no Olá." };

  // Dois cliques seguidos devolvem a mesma cobrança, não duas.
  const tipo = forma === "cartao" ? "CREDIT_CARD" : "PIX";
  const { data: igual } = await admin.from("cobrancas").select("id,pix_payload,invoice_url")
    .eq("cliente_ref", doc.digitos).eq("servico_id", plano.data.id).eq("valor_cents", valor).eq("billing_type", tipo).eq("origem", "hexx").eq("status", "pending")
    .gte("created_at", new Date(Date.now() - 10 * 60_000).toISOString()).order("id", { ascending: false }).limit(1).maybeSingle();
  if (igual) return { ok: true, id: igual.id, valor, forma, parcelas, pix: igual.pix_payload, link: igual.invoice_url, repetida: true };

  const customerId = await asaas.createCustomer({ name: nome, cpfCnpj: doc.digitos, email });
  const descricao = `${servico.shortTitle} — ${nome}`;
  // Quem recebe pela conversa nem sempre paga na hora: três dias, contando hoje.
  const dueDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(Date.now() + 2 * 86_400_000));
  const pagamento = forma === "cartao"
    ? await asaas.createCardPayment({ customerId, value: valor / 100, description: descricao, dueDate, installmentCount: parcelas > 1 ? parcelas : undefined })
    : await asaas.createPixPayment({ customerId, value: valor / 100, description: descricao, dueDate });
  const qr = forma === "pix" ? await asaas.getPixQrCode(pagamento.id) : null;

  const { data: criada, error } = await admin.from("cobrancas").insert({
    cliente_ref: doc.digitos,
    servico_id: plano.data.id,
    asaas_customer_id: customerId,
    asaas_payment_id: pagamento.id,
    valor_cents: valor,
    valor_original_cents: Math.max(valor, servico.priceCents),
    desconto_cents: Math.max(0, servico.priceCents - valor),
    desconto_tipo: valor < servico.priceCents ? "valor_combinado" : null,
    origem: "hexx",
    status: "pending",
    billing_type: tipo,
    pix_payload: qr?.payload ?? null,
    pix_image: qr?.encodedImage ?? null,
    invoice_url: pagamento.invoiceUrl ?? null,
    dados_cliente: { name: nome, email, phone: telefone, assunto: assuntoDoServico(servico.slug), slug: servico.slug, summary: null, modalidade: "sem_agendamento", canal_resultado: "email", codigo_desconto: null } as never,
    poll_token: crypto.randomUUID(),
    modalidade: "sem_agendamento",
    canal_resultado: "email",
  }).select("id").single();
  // A cobrança já existe no Asaas: sem o registro aqui, o pagamento não abriria o caso. Melhor dizer do que mandar um Pix órfão.
  if (error || !criada) throw new Error(`cobranca: ${error?.message ?? "não gravou"} (asaas ${pagamento.id})`);
  await registrarEventoFunil(admin, "cobranca_criada", { cobrancaId: criada.id, clienteRef: doc.digitos, servicoId: plano.data.id, origem: "hexx", metadata: { metodo: forma } });
  return { ok: true, id: criada.id, valor, forma, parcelas, pix: qr?.payload ?? null, link: pagamento.invoiceUrl ?? null, repetida: false };
}

export type PainelParaHexx = Awaited<ReturnType<typeof painelParaHexx>>;
export type FichaParaHexx = NonNullable<Awaited<ReturnType<typeof fichaParaHexx>>>;
