import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import {
  CHAVES_EDITAVEIS,
  clearSystemSecret,
  getModelosIa,
  getSystemSecret,
  listSystemSecretsStatus,
  setModeloIa,
  setSystemSecret,
  testarChave,
} from "@/lib/systemSecrets";
import { FUNCOES_IA, MODELO_PADRAO, listarModelos, modeloPermitido, type FuncaoIa } from "@/lib/modelosIa";
import { registrarErro } from "@/lib/observability";

export const runtime = "nodejs";

async function exigirAdmin() {
  const supabase = await createClient();
  if (!supabase) return { error: NextResponse.json({ error: "service_unavailable" }, { status: 503 }) };
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { error: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
  const { data: staff } = await supabase.from("staff").select("id,role").eq("id", userId).maybeSingle();
  if (!staff || staff.role !== "admin") return { error: NextResponse.json({ error: "forbidden" }, { status: 403 }) };
  const admin = adminClient();
  if (!admin) return { error: NextResponse.json({ error: "service_role_not_configured" }, { status: 503 }) };
  return { admin, userId };
}

// GET — nunca devolve o valor da chave, só de onde ela está vindo (banco/
// ambiente/nenhuma) e quando foi trocada pela última vez. Mesma filosofia
// da Vercel pra variável "Sensitive": grava, mas não relê.
export async function GET() {
  const ctx = await exigirAdmin();
  if (ctx.error) return ctx.error;
  const [status, escolhidos, catalogo] = await Promise.all([listSystemSecretsStatus(ctx.admin), getModelosIa(ctx.admin), listarModelos()]);
  return NextResponse.json(
    { chaves: CHAVES_EDITAVEIS, status, modelos: { funcoes: FUNCOES_IA, padrao: MODELO_PADRAO, escolhidos, catalogo } },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const ctx = await exigirAdmin();
  if (ctx.error) return ctx.error;

  const body = (await request.json().catch(() => null)) as {
    chave?: string;
    valor?: string;
    acao?: "salvar" | "limpar" | "definir-modelo" | "testar";
    funcao?: FuncaoIa;
    modelo?: string;
  } | null;
  if (body?.acao === "definir-modelo") {
    const funcao = FUNCOES_IA.find((f) => f.id === body.funcao)?.id;
    const modelo = (body.modelo || "").trim();
    if (!funcao || (modelo && !modeloPermitido(funcao, modelo))) return NextResponse.json({ error: "modelo_invalido" }, { status: 400 });
    try {
      await setModeloIa(ctx.admin, funcao, modelo);
      return NextResponse.json({ ok: true });
    } catch (e) {
      return NextResponse.json({ error: "modelo_save_failed", detail: (e as Error).message }, { status: 502 });
    }
  }
  const chave = body?.chave?.trim();
  if (!chave || !CHAVES_EDITAVEIS.some((item) => item.chave === chave)) {
    return NextResponse.json({ error: "chave_invalida" }, { status: 400 });
  }

  try {
    if (body?.acao === "limpar") {
      await clearSystemSecret(ctx.admin, chave);
      return NextResponse.json({ ok: true });
    }
    if (body?.acao === "testar") {
      const valor = (body.valor || "").trim() || (await getSystemSecret(ctx.admin, chave)) || "";
      if (!valor) return NextResponse.json({ ok: false, detail: "Nenhuma chave pra testar — cole um valor ou salve primeiro." });
      const resultado = await testarChave(chave, valor);
      return NextResponse.json(resultado);
    }
    const valor = (body?.valor || "").trim();
    if (!valor) return NextResponse.json({ error: "valor_vazio" }, { status: 400 });
    await setSystemSecret(ctx.admin, chave, valor, ctx.userId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const err = e as Error;
    await registrarErro(ctx.admin, {
      origem: "system_secrets_route",
      codigo: err.message === "vault_key_not_configured" ? "vault_key_not_configured" : "system_secret_save_failed",
      mensagem: err.message,
      rota: "/api/system-secrets",
      severidade: "erro",
      contexto: { chave },
    });
    return NextResponse.json({ error: "system_secret_save_failed", detail: err.message }, { status: 502 });
  }
}
