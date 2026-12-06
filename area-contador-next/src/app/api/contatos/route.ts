import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { enviarRespostaContato } from "@/lib/notify";

export const runtime = "nodejs";

// Contatos do site e compras não concluídas, para a equipe retornar. Passa por
// aqui (service_role) porque leads_empresariais não tem política de leitura.
async function equipe() {
  const supabase = await createClient();
  if (!supabase) return { erro: 503 as const };
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { erro: 401 as const };
  const { data: staff } = await supabase.from("staff").select("id,role").eq("id", userId).maybeSingle();
  if (!staff || String(staff.role).toLowerCase() === "parceiro") return { erro: 403 as const };
  const admin = adminClient();
  if (!admin) return { erro: 503 as const };
  return { admin, ehAdmin: String(staff.role).toLowerCase() === "admin" };
}

export async function GET() {
  const acesso = await equipe();
  if ("erro" in acesso) return NextResponse.json({ error: "sem_acesso" }, { status: acesso.erro });
  const [leads, cobrancas, pagos] = await Promise.all([
    acesso.admin.from("leads_empresariais" as never).select("id,nome,email,telefone,mensagem,status,created_at").order("created_at", { ascending: false }).limit(100),
    acesso.admin.from("cobrancas").select("id,cliente_ref,created_at,valor_cents,billing_type,dados_cliente").eq("origem", "checkout_publico").eq("status", "pending").order("created_at", { ascending: false }).limit(50),
    acesso.admin.from("cobrancas").select("cliente_ref,paid_at").eq("status", "paid").order("paid_at", { ascending: false }).limit(500),
  ]);
  if (leads.error || cobrancas.error) return NextResponse.json({ error: "falha_ao_carregar" }, { status: 502 });
  // Quem pagou depois da tentativa não precisa mais ser chamado.
  const naoConcluidas = (cobrancas.data || [])
    .filter((c) => !(pagos.data || []).some((p) => p.cliente_ref === c.cliente_ref && (p.paid_at || "") > (c.created_at || "")))
    .map((c) => {
      const d = (c.dados_cliente || {}) as { name?: string; phone?: string; email?: string; assunto?: string };
      return { id: c.id, created_at: c.created_at, valor_cents: c.valor_cents, billing_type: c.billing_type, nome: d.name || "", telefone: d.phone || "", email: d.email || "", assunto: d.assunto || "" };
    });
  return NextResponse.json({ ehAdmin: acesso.ehAdmin, leads: leads.data || [], naoConcluidas }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const acesso = await equipe();
  if ("erro" in acesso) return NextResponse.json({ error: "sem_acesso" }, { status: acesso.erro });
  const body = (await request.json().catch(() => null)) as { id?: number; respondido?: boolean; resposta?: string; excluir?: boolean } | null;
  if (!body?.id) return NextResponse.json({ error: "invalid_params" }, { status: 400 });
  if (body.excluir) {
    if (!acesso.ehAdmin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const { error } = await acesso.admin.from("leads_empresariais" as never).delete().eq("id", body.id);
    if (error) return NextResponse.json({ error: "falha_ao_excluir" }, { status: 502 });
    return NextResponse.json({ ok: true });
  }
  if (typeof body.resposta === "string") {
    const resposta = body.resposta.trim().slice(0, 4000);
    if (resposta.length < 2) return NextResponse.json({ error: "invalid_params" }, { status: 400 });
    const { data } = await acesso.admin.from("leads_empresariais" as never).select("nome,email,mensagem").eq("id", body.id).maybeSingle();
    const lead = data as { nome: string; email: string | null; mensagem: string | null } | null;
    if (!lead?.email) return NextResponse.json({ error: "sem_email" }, { status: 400 });
    const envio = (await enviarRespostaContato(lead.email, lead.nome, resposta)) as { ok?: boolean };
    if (!envio.ok) return NextResponse.json({ error: "email_nao_enviado" }, { status: 502 });
    // A resposta fica junto da pergunta, para a equipe ver o histórico.
    const quando = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    const { error: erroSalvar } = await acesso.admin
      .from("leads_empresariais" as never)
      .update({ mensagem: `${lead.mensagem || ""}\n\n--- Resposta enviada em ${quando} ---\n${resposta}`, status: "respondido", respondido_em: new Date().toISOString() } as never)
      .eq("id", body.id);
    return NextResponse.json({ ok: true, historico: !erroSalvar });
  }
  const { error } = await acesso.admin
    .from("leads_empresariais" as never)
    .update({ status: body.respondido === false ? "novo" : "respondido", respondido_em: body.respondido === false ? null : new Date().toISOString() } as never)
    .eq("id", body.id);
  if (error) return NextResponse.json({ error: "falha_ao_salvar" }, { status: 502 });
  return NextResponse.json({ ok: true });
}
