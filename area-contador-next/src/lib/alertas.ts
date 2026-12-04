// Avisos para a equipe: tudo que não pode passar despercebido (contato novo,
// pagamento que falhou, integração fora do ar). Sai por três caminhos ao mesmo
// tempo — sino do painel, e-mail e WhatsApp — para um canal quebrado não
// esconder o aviso, como aconteceu com os contatos do site em out/nov 2026.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./supabase/database.types";
import * as notify from "./notify";

const SITE_URL = process.env.SITE_URL || "https://www.olacontador.com.br";

export function escaparHtml(v: string): string {
  return v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function resumoEnvio(r: unknown): string {
  const x = r as { skipped?: boolean; ok?: boolean; error?: unknown } | undefined;
  if (!x) return "sem_resposta";
  if (x.skipped) return "nao_configurado";
  if (x.ok) return "enviado";
  return `falhou: ${JSON.stringify(x.error).slice(0, 200)}`;
}

// `painel: false` / `whatsapp: false` quando quem chama já avisa por esse
// canal (evita aviso em dobro); o e-mail sai sempre.
export async function alertarEquipe(
  admin: SupabaseClient<Database>,
  titulo: string,
  linhas: string[] = [],
  opcoes: { painel?: boolean; whatsapp?: boolean; clienteRef?: string | null } = {},
) {
  try {
    const texto = [titulo, ...linhas].join(" · ").replace(/\s+/g, " ").slice(0, 600);
    const { error } = opcoes.painel === false ? { error: null } : await admin.from("notificacoes").insert({
      text: texto,
      time: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }),
      unread: true,
      ...(opcoes.clienteRef ? { cliente_ref: opcoes.clienteRef } : {}),
    });
    const destinos = (process.env.ALERT_EMAIL || "").split(",").map((e) => e.trim()).filter(Boolean);
    const html = `<p><strong>${escaparHtml(titulo)}</strong></p>${linhas.map((l) => `<p>${escaparHtml(l)}</p>`).join("")}<p><a href="${SITE_URL}/painel">Abrir o painel</a></p>`;
    const [email, whatsapp] = await Promise.all([
      destinos.length
        ? Promise.all(destinos.map((d) => notify.sendEmail(d, `[Olá, Contador] ${titulo}`, html))).then((r) => r.find((x) => !(x as { ok?: boolean }).ok) ?? r[0])
        : Promise.resolve({ skipped: true }),
      opcoes.whatsapp === false ? Promise.resolve({ skipped: true }) : notify.notifyAdminResumoDiario(texto),
    ]);
    console.log(`[alerta] painel=${error ? error.message : "ok"} email=${resumoEnvio(email)} whatsapp=${resumoEnvio(whatsapp)}`);
  } catch (e) {
    console.error("[alerta] falhou:", (e as Error).message);
  }
}

// Cliente escreveu no chat (portal ou WhatsApp). Avisa só a primeira mensagem
// de cada conversa: se ele já tinha escrito nos últimos 15 minutos, a equipe
// já foi avisada e não recebe um e-mail por linha.
export async function avisarMensagemDoCliente(
  admin: SupabaseClient<Database>,
  clienteId: string,
  previa: string,
  canal: "portal" | "whatsapp",
  jaGravada = true,
) {
  try {
    const desde = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const { count } = await admin
      .from("mensagens")
      .select("id", { count: "exact", head: true })
      .eq("cliente_id", clienteId)
      .eq("sender", "client")
      .gte("created_at", desde);
    // `jaGravada`: a mensagem atual já está no banco e entra na contagem.
    if ((count || 0) > (jaGravada ? 1 : 0)) return;
    const { data: cli } = await admin.from("clientes").select("name, phone, email").eq("id", clienteId).maybeSingle();
    await alertarEquipe(
      admin,
      `Mensagem nova de ${cli?.name || "cliente"} (${canal === "portal" ? "chat da área do cliente" : "WhatsApp"})`,
      [`"${previa.replace(/\s+/g, " ").slice(0, 300)}"`, `WhatsApp: ${cli?.phone || "—"}`, `E-mail: ${cli?.email || "—"}`],
      { painel: false, clienteRef: clienteId },
    );
  } catch (e) {
    console.error("[alerta] mensagem do cliente:", (e as Error).message);
  }
}

const QUINZE_MIN = 15 * 60 * 1000;

function contatosDoCliente(cli: { phone?: string | null; email?: string | null } | null) {
  return [`WhatsApp: ${cli?.phone || "—"}`, `E-mail: ${cli?.email || "—"}`];
}

function trecho(texto: string, max = 300) {
  return `"${texto.replace(/\s+/g, " ").trim().slice(0, max)}"`;
}

// Cliente anexou um documento pela área do cliente (página de Documentos ou
// checklist do atendimento). O upload vai do navegador direto pro banco, então
// o portal chama isto logo depois. Avisa só o primeiro de uma leva: se ele já
// tinha mandado outro arquivo nos 15 minutos antes, a equipe já foi avisada.
// O sino do painel já é tocado por um gatilho do banco, então aqui é só
// e-mail e WhatsApp.
export async function avisarDocumentoDoCliente(admin: SupabaseClient<Database>, clienteId: string, documentoId: number) {
  try {
    const { data: doc } = await admin
      .from("documentos")
      .select("id, cliente_ref, file_name, checklist_item, uploaded_by, created_at")
      .eq("id", documentoId)
      .maybeSingle();
    if (!doc || doc.cliente_ref !== clienteId || doc.uploaded_by !== "client" || !doc.created_at) return;
    const enviadoEm = new Date(doc.created_at).getTime();
    if (Date.now() - enviadoEm > 10 * 60 * 1000) return; // só arquivo recém-enviado
    const { count } = await admin
      .from("documentos")
      .select("id", { count: "exact", head: true })
      .eq("cliente_ref", clienteId)
      .eq("uploaded_by", "client")
      .neq("id", doc.id)
      .not("mime", "like", "audio/%")
      .gte("created_at", new Date(enviadoEm - QUINZE_MIN).toISOString())
      .lte("created_at", doc.created_at);
    if ((count || 0) > 0) return;
    const { data: cli } = await admin.from("clientes").select("name, phone, email").eq("id", clienteId).maybeSingle();
    await alertarEquipe(
      admin,
      `Documento enviado por ${cli?.name || "cliente"} (área do cliente)`,
      [`Arquivo: ${doc.file_name}`, ...(doc.checklist_item ? [`Item: ${doc.checklist_item}`] : []), ...contatosDoCliente(cli)],
      { painel: false, clienteRef: clienteId },
    );
  } catch (e) {
    console.error("[alerta] documento do cliente:", (e as Error).message);
  }
}

// Cliente escreveu na Caixa Postal (usada quando o chat está bloqueado ou o
// atendimento já terminou). Mesmo silêncio de 15 minutos do chat. Aqui não
// existe gatilho no banco, então o sino do painel também toca.
export async function avisarCaixaPostalDoCliente(admin: SupabaseClient<Database>, clienteId: string, assunto: string, mensagem: string) {
  try {
    const { count } = await admin
      .from("caixa_postal")
      .select("id", { count: "exact", head: true })
      .eq("cliente_ref", clienteId)
      .eq("remetente", "cliente")
      .gte("created_at", new Date(Date.now() - QUINZE_MIN).toISOString());
    if ((count || 0) > 1) return; // a mensagem atual já está no banco
    const { data: cli } = await admin.from("clientes").select("name, phone, email").eq("id", clienteId).maybeSingle();
    await alertarEquipe(
      admin,
      `Mensagem na Caixa Postal de ${cli?.name || "cliente"}`,
      [`Assunto: ${assunto}`, trecho(mensagem), ...contatosDoCliente(cli)],
      { clienteRef: clienteId },
    );
  } catch (e) {
    console.error("[alerta] caixa postal:", (e as Error).message);
  }
}

// Cliente enviou (ou complementou) o relato do atendimento. O sino já é
// tocado por gatilho do banco; aqui vão e-mail e WhatsApp.
export async function avisarRelatoDoCliente(
  admin: SupabaseClient<Database>,
  clienteId: string,
  assunto: string | null,
  descricao: string,
  complemento: boolean,
) {
  try {
    const { data: cli } = await admin.from("clientes").select("name, phone, email").eq("id", clienteId).maybeSingle();
    await alertarEquipe(
      admin,
      `Relato do atendimento ${complemento ? "complementado" : "enviado"} por ${cli?.name || "cliente"}`,
      [...(assunto ? [`Assunto: ${assunto}`] : []), ...(descricao.trim() ? [trecho(descricao)] : []), ...contatosDoCliente(cli)],
      { painel: false, clienteRef: clienteId },
    );
  } catch (e) {
    console.error("[alerta] relato do cliente:", (e as Error).message);
  }
}
