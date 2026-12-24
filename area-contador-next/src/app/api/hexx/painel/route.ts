import { NextResponse } from "next/server";
import { chaveDaHexxConfere, painelParaHexx } from "@/lib/hexx";
import { adminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const SEM_COPIA = { headers: { "Cache-Control": "no-store" } };

// GET /api/hexx/painel: as listas do Olá para a área do contador da Hexx (só leitura).
export async function GET(request: Request) {
  if (!chaveDaHexxConfere(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401, ...SEM_COPIA });
  const admin = adminClient();
  if (!admin) return NextResponse.json({ error: "service_role_not_configured" }, { status: 503, ...SEM_COPIA });
  try {
    return NextResponse.json(await painelParaHexx(admin), SEM_COPIA);
  } catch (erro) {
    console.error("[hexx] painel", erro instanceof Error ? erro.message : erro);
    return NextResponse.json({ error: "read_failed" }, { status: 502, ...SEM_COPIA });
  }
}
