import { NextResponse } from "next/server";
import { chaveDaHexxConfere, fichaParaHexx } from "@/lib/hexx";
import { adminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const SEM_COPIA = { headers: { "Cache-Control": "no-store" } };

// GET /api/hexx/clientes/{ref}: a ficha de um cliente do Olá para a Hexx (só leitura).
export async function GET(request: Request, { params }: { params: Promise<{ ref: string }> }) {
  if (!chaveDaHexxConfere(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401, ...SEM_COPIA });
  const admin = adminClient();
  if (!admin) return NextResponse.json({ error: "service_role_not_configured" }, { status: 503, ...SEM_COPIA });
  try {
    const ficha = await fichaParaHexx(admin, (await params).ref);
    return ficha ? NextResponse.json(ficha, SEM_COPIA) : NextResponse.json({ error: "not_found" }, { status: 404, ...SEM_COPIA });
  } catch (erro) {
    console.error("[hexx] ficha", erro instanceof Error ? erro.message : erro);
    return NextResponse.json({ error: "read_failed" }, { status: 502, ...SEM_COPIA });
  }
}
