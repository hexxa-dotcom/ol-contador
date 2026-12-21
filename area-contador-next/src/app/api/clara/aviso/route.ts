import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { adminClient } from "@/lib/supabase/admin";
import { alertarEquipe } from "@/lib/alertas";
import * as notify from "@/lib/notify";

export const runtime = "nodejs";

// POST /api/clara/aviso — a Clara (bot do Chatwoot) avisa a equipe de que tem
// cliente esperando resposta, ou de que uma mensagem não chegou. Sai pelos
// mesmos três caminhos de todo aviso da equipe: sino do painel, e-mail e o
// WhatsApp do resumo diário. Protegido pela mesma chave combinada com a Clara
// (cabeçalho x-clara-chave).
function chaveConfere(recebida: string | null) {
  const esperada = process.env.CLARA_CHAVE || "";
  if (!esperada || !recebida) return false;
  const a = Buffer.from(recebida);
  const b = Buffer.from(esperada);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!chaveConfere(request.headers.get("x-clara-chave"))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { titulo?: unknown; linhas?: unknown; lista?: { cabecalho?: unknown; itens?: unknown } } | null;
  const titulo = typeof body?.titulo === "string" ? body.titulo.trim().slice(0, 120) : "";
  const linhas = (Array.isArray(body?.linhas) ? body.linhas : [])
    .filter((l): l is string => typeof l === "string" && l.trim().length > 0)
    .slice(0, 12)
    .map((l) => l.trim().slice(0, 400));
  if (!titulo) return NextResponse.json({ error: "invalid_params" }, { status: 400 });

  const admin = adminClient();
  if (!admin) return NextResponse.json({ error: "service_role_not_configured" }, { status: 503 });

  // `lista`: pendências numeradas. No WhatsApp vai uma por linha (modelo próprio);
  // no e-mail, cada item é um parágrafo. Sem o modelo aprovado, cai no resumo em linha única.
  const cabecalho = typeof body?.lista?.cabecalho === "string" ? body.lista.cabecalho.trim().slice(0, 200) : "";
  const itens = (Array.isArray(body?.lista?.itens) ? body.lista.itens : [])
    .filter((l): l is string => typeof l === "string" && l.trim().length > 0)
    .slice(0, 3)
    .map((l) => l.trim().slice(0, 300));
  if (cabecalho && itens.length) {
    await alertarEquipe(admin, titulo, [cabecalho, ...itens.map((it, i) => `${i + 1}) ${it}`), ...linhas], { whatsapp: false });
    const envio = (await notify.notifyAdminPendencias(cabecalho, itens)) as { ok?: boolean };
    if (!envio.ok) {
      const plano = [titulo, cabecalho, ...itens.map((it, i) => `${i + 1}) ${it}`), ...linhas].join(" · ").replace(/\s+/g, " ").slice(0, 600);
      await notify.notifyAdminResumoDiario(plano);
      return NextResponse.json({ ok: true, whatsapp: "resumo_em_linha" });
    }
    return NextResponse.json({ ok: true, whatsapp: "lista" });
  }

  await alertarEquipe(admin, titulo, linhas);
  return NextResponse.json({ ok: true });
}
