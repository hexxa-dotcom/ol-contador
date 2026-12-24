import { NextResponse } from "next/server";
import { chaveDaHexxConfere, servicosParaHexx } from "@/lib/hexx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const SEM_COPIA = { headers: { "Cache-Control": "no-store" } };

// GET /api/hexx/servicos: o catálogo com o link de contratação de cada serviço.
export async function GET(request: Request) {
  if (!chaveDaHexxConfere(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401, ...SEM_COPIA });
  return NextResponse.json({ servicos: servicosParaHexx() }, SEM_COPIA);
}
