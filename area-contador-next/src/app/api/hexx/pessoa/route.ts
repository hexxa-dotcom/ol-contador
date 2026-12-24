import { NextResponse } from "next/server";
import { chaveDaHexxConfere, pessoaParaHexx } from "@/lib/hexx";
import { adminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const SEM_COPIA = { headers: { "Cache-Control": "no-store" } };

// POST /api/hexx/pessoa: acha no Olá a pessoa de uma conversa. É POST só para o
// telefone, o e-mail e o CPF não irem no endereço; não grava nada.
export async function POST(request: Request) {
  if (!chaveDaHexxConfere(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401, ...SEM_COPIA });
  const admin = adminClient();
  if (!admin) return NextResponse.json({ error: "service_role_not_configured" }, { status: 503, ...SEM_COPIA });
  const busca = (await request.json().catch(() => null)) as Record<string, string> | null;
  if (!busca || !(busca.telefone || busca.email || busca.documento)) return NextResponse.json({ error: "invalid_params" }, { status: 400, ...SEM_COPIA });
  try {
    return NextResponse.json(await pessoaParaHexx(admin, busca), SEM_COPIA);
  } catch (erro) {
    console.error("[hexx] pessoa", erro instanceof Error ? erro.message : erro);
    return NextResponse.json({ error: "read_failed" }, { status: 502, ...SEM_COPIA });
  }
}
