import { NextResponse } from "next/server";
import { chaveDaHexxConfere, cobrarPelaHexx, type PedidoDeCobranca } from "@/lib/hexx";
import { registrarErro } from "@/lib/observability";
import { adminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const SEM_COPIA = { headers: { "Cache-Control": "no-store" } };

export const maxDuration = 60;

// POST /api/hexx/cobranca: Pix ou cartão com o valor combinado na conversa.
export async function POST(request: Request) {
  if (!chaveDaHexxConfere(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401, ...SEM_COPIA });
  const admin = adminClient();
  if (!admin) return NextResponse.json({ error: "service_role_not_configured" }, { status: 503, ...SEM_COPIA });
  const pedido = (await request.json().catch(() => null)) as PedidoDeCobranca | null;
  if (!pedido) return NextResponse.json({ error: "invalid_params" }, { status: 400, ...SEM_COPIA });
  try {
    const r = await cobrarPelaHexx(admin, pedido);
    return NextResponse.json(r, { status: r.ok ? 200 : 422, ...SEM_COPIA });
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : String(erro);
    await registrarErro(admin, { origem: "hexx_cobranca", codigo: "cobranca_falhou", mensagem, rota: "/api/hexx/cobranca", severidade: "critico" });
    return NextResponse.json({ ok: false, erro: "Não consegui gerar a cobrança. Confira no Financeiro do Olá antes de tentar de novo." }, { status: 502, ...SEM_COPIA });
  }
}
