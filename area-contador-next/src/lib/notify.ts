// Camada de notificações externas: e-mail (Resend) e WhatsApp (Meta Cloud API).
// Cada canal tem seu próprio guard — envia só o que estiver configurado no .env.
import {
  whatsappConfigured as waConfigured,
  templateConfigured as waTemplateConfigured,
  adminTemplateConfigured as waAdminTemplateConfigured,
  digestTemplateConfigured as waDigestTemplateConfigured,
  sendWhatsAppTemplate,
  sendWhatsAppAdminTemplate,
  sendWhatsAppDigestTemplate,
  sendWhatsAppPendenciasTemplate,
} from "./whatsapp";
import { HEXX_WHATSAPP_VISIVEL, OLA_EMAIL, linkWhatsApp } from "./contato";

const RESEND_API_KEY = process.env.RESEND_API_KEY || "";
const RESEND_FROM = process.env.RESEND_FROM || "Olá, Contador <contato@olacontador.com.br>";

function emailConfigured() {
  return !!RESEND_API_KEY;
}

async function sendEmail(to: string, subject: string, html: string, replyTo?: string) {
  if (!emailConfigured() || !to) return { skipped: true };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: RESEND_FROM, to, subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error("[email] erro:", (data as { message?: string })?.message || JSON.stringify(data));
    return { ok: false, error: data };
  }
  return { ok: true, id: (data as { id?: string }).id };
}

// Layout único reaproveitado por todo e-mail transacional — extraído do que
// era uma string HTML só dentro de notifyCliente, pra poder ser usado
// também no e-mail de senha/primeiro acesso (ver EMAIL_PRIMEIRO_ACESSO_HTML
// mais abaixo, colado manualmente no Supabase Auth porque aquele e-mail é
// disparado pelo próprio Supabase, fora do código deste app).
function buildEmailHtml(params: { greeting: string; bodyHtml: string; ctaLabel?: string; ctaUrl?: string; preContratacao?: boolean }): string {
  // Visual do site (16/12/2026): topo verde-escuro, cartão branco arredondado,
  // botão em pílula verde e rodapé verde. Só estilos em linha e tabelas, que
  // funcionam nos leitores de e-mail.
  const cta = params.ctaLabel && params.ctaUrl
    ? `<div style="margin-top:26px;text-align:center;">
        <a href="${params.ctaUrl}" style="display:inline-block;background:#0F6B56;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:15px;line-height:52px;height:52px;padding:0 32px;border-radius:999px;">${params.ctaLabel}</a>
      </div>`
    : "";
  const link = "color:#CFE0D9;text-decoration:none;font-weight:600;";
  return `<div style="background-color:#FAF6F0;padding:28px 14px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <div style="max-width:560px;margin:0 auto;">
      <div style="background-color:#0E3B30;background-image:linear-gradient(135deg,#0E3B30 0%,#14503F 100%);border-radius:28px 28px 0 0;padding:30px 28px 56px;text-align:left;">
        <div style="font-size:24px;font-weight:800;color:#FFFFFF;letter-spacing:-0.5px;line-height:1.2;">Olá<span style="color:#EE6436;">,</span> Contador<span style="color:#EE6436;">.</span></div>
        <div style="font-size:13px;color:#CFE0D9;margin-top:6px;line-height:1.4;">Contador de verdade para resolver o seu caso, 100% online.</div>
      </div>
      <div style="background:#FFFFFF;border:1px solid #EAE3D8;border-radius:24px;margin-top:-32px;padding:28px 26px;color:#17201D;font-size:15px;line-height:1.6;box-shadow:0 18px 40px -24px rgba(14,59,48,.35);">
        <p style="margin-top:0;font-size:18px;font-weight:800;letter-spacing:-0.2px;color:#0E3B30;">${params.greeting}</p>
        <div>${params.bodyHtml}</div>
        ${cta}
      </div>
      <div style="background-color:#0E3B30;border-radius:24px;margin-top:14px;padding:22px 26px;text-align:center;font-size:12.5px;color:#CFE0D9;line-height:1.8;">
        ${params.preContratacao ? "Você recebeu este e-mail porque deixou uma mensagem no" : "Este é um e-mail automático do"} <strong style="color:#FFFFFF;">Olá, Contador</strong>.<br>
        <a href="https://www.olacontador.com.br" style="${link}">www.olacontador.com.br</a>
        <div style="margin-top:8px;">
          <a href="https://instagram.com/olacontador" style="${link}">@olacontador no Instagram</a>
${params.preContratacao ? "" : `&nbsp;·&nbsp;
          <a href="${linkWhatsApp("Olá! Recebi um e-mail da Olá, Contador e quero falar com vocês.")}" style="${link}">WhatsApp ${HEXX_WHATSAPP_VISIVEL}</a>`}
          &nbsp;·&nbsp;
          <a href="mailto:${OLA_EMAIL}" style="${link}">${OLA_EMAIL}</a>
        </div>
        <div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,.12);font-size:12px;color:#9DB8AE;">
          Um serviço da <a href="https://hexxdigital.com.br" style="${link}">Hexx</a> · HEXX Serviços Digitais Ltda · CNPJ 62.414.421/0001-16
        </div>
      </div>
    </div>
  </div>`;
}

function whatsappConfigured() {
  return waConfigured();
}
function whatsappOutboundConfigured() {
  return waTemplateConfigured();
}

// Resposta da equipe a quem deixou mensagem antes de contratar: sem o link do
// WhatsApp, que é só para quem já é cliente.
async function enviarRespostaContato(to: string, nome: string, resposta: string) {
  const seguro = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const html = buildEmailHtml({
    greeting: `Olá, ${seguro(nome.split(" ")[0])}!`,
    bodyHtml: `<p style="white-space:pre-wrap">${seguro(resposta)}</p><p>Para continuar a conversa, é só responder este e-mail.</p>`,
    ctaLabel: "Ver preços e contratar",
    ctaUrl: "https://www.olacontador.com.br/precos",
    preContratacao: true,
  });
  return sendEmail(to, "Sua dúvida no Olá, Contador", html, OLA_EMAIL);
}

// Confirmação automática para quem escreveu pelo site: ninguém fica no vácuo.
async function confirmarContatoRecebido(to: string, nome: string) {
  const seguro = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const html = buildEmailHtml({
    greeting: `Olá, ${seguro(nome.split(" ")[0] || "tudo bem")}!`,
    bodyHtml: `<p>Recebemos sua mensagem. Um contador da nossa equipe vai responder em até <strong>24 horas</strong>, por este e-mail ou pelo WhatsApp que você informou.</p><p>Se quiser adiantar, é só responder este e-mail com mais detalhes ou documentos.</p>`,
    ctaLabel: "Ver preços e contratar",
    ctaUrl: "https://www.olacontador.com.br/precos",
    preContratacao: true,
  });
  return sendEmail(to, "Recebemos sua mensagem · Olá, Contador", html, OLA_EMAIL);
}

async function sendWhatsApp(toPhone: string, body: string, options: { subject?: string } = {}) {
  if (!whatsappOutboundConfigured() || !toPhone) return { skipped: true };
  const result = await sendWhatsAppTemplate(toPhone, { subject: options.subject, body });
  if ("skipped" in result) return result;
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true, sid: result.messageId };
}

const ADMIN_WHATSAPP_PHONE = process.env.WHATSAPP_ADMIN_PHONE || "";

function adminWhatsappConfigured() {
  return waAdminTemplateConfigured() && !!ADMIN_WHATSAPP_PHONE;
}

// Aviso interno pro contador (não pro cliente) de que entrou uma solicitação
// nova — usa um template dedicado (nome, serviço, valor, botão pro painel),
// separado do genérico usado nas notificações pro cliente. Enquanto não há
// número de produção próprio, vai pro WhatsApp pessoal do contador,
// cadastrado como destinatário de teste.
async function notifyAdminNovaSolicitacao(params: { cliente: string; servico: string; valorCents: number }) {
  if (!adminWhatsappConfigured()) return { skipped: true };
  const valor = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format((params.valorCents || 0) / 100);
  const result = await sendWhatsAppAdminTemplate(ADMIN_WHATSAPP_PHONE, { cliente: params.cliente, servico: params.servico, valor });
  if ("skipped" in result) return result;
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true, sid: result.messageId };
}

function digestWhatsappConfigured() {
  return waDigestTemplateConfigured() && !!ADMIN_WHATSAPP_PHONE;
}

// Resumo diário pro contador — agenda do dia + Atendimento Express pendente,
// disparado uma vez por dia pelo cron (src/app/api/cron/whatsapp-digest).
async function notifyAdminResumoDiario(texto: string) {
  if (!digestWhatsappConfigured()) return { skipped: true };
  const result = await sendWhatsAppDigestTemplate(ADMIN_WHATSAPP_PHONE, texto);
  if ("skipped" in result) return result;
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true, sid: result.messageId };
}

// Lista de pendências (uma por linha) no WhatsApp do contador. Se o modelo ainda não
// existir ou falhar, quem chama cai no resumo em linha única.
async function notifyAdminPendencias(cabecalho: string, itens: string[]) {
  if (!waConfigured() || !ADMIN_WHATSAPP_PHONE) return { skipped: true };
  const result = await sendWhatsAppPendenciasTemplate(ADMIN_WHATSAPP_PHONE, cabecalho, itens);
  if ("skipped" in result) return result;
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true, sid: result.messageId };
}

type ClienteNotify = { name?: string | null; email?: string | null; phone?: string | null; canal_resultado?: string | null };

// Dispara em todos os canais disponíveis do cliente (e-mail + WhatsApp), não é
// mais um "ou" por canal preferido — a notificação chega por onde o cliente
// puder ser alcançado.
async function notifyCliente(cliente: ClienteNotify | null, subject: string, message: string, _options: { channel?: string } = {}) {
  if (!cliente) return {};
  const results: Record<string, unknown> = {};
  try {
    if (emailConfigured() && cliente.email) {
      const html = buildEmailHtml({
        greeting: `Olá, ${cliente.name || "Cliente"}!`,
        bodyHtml: message,
        ctaLabel: "Acessar minha área",
        // Direto para a área: quem já entrou cai nela; quem não, na entrada.
        ctaUrl: "https://www.olacontador.com.br/portal",
      });
      results.email = await sendEmail(cliente.email, subject, html);
    }
    if (whatsappOutboundConfigured() && cliente.phone) {
      const texto = String(message || "").replace(/<[^>]+>/g, "");
      results.whatsapp = await sendWhatsApp(cliente.phone, texto, { subject });
    }
  } catch (e) {
    console.error("[notify] falha:", (e as Error).message);
  }
  return results;
}

function anyConfigured() {
  return emailConfigured() || whatsappConfigured();
}

export {
  emailConfigured,
  whatsappConfigured,
  whatsappOutboundConfigured,
  anyConfigured,
  sendEmail,
  enviarRespostaContato,
  confirmarContatoRecebido,
  sendWhatsApp,
  notifyCliente,
  notifyAdminNovaSolicitacao,
  notifyAdminResumoDiario,
  notifyAdminPendencias,
};
