// Checagem diária (roda junto do cron de lembretes): avisa se o pagamento
// parou, se há contato do site sem resposta ou alguém que não concluiu a compra.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./supabase/database.types";
import * as asaas from "./asaas";
import { alertarEquipe } from "./alertas";

export async function verificarSaude(admin: SupabaseClient<Database>) {
  const problemas: string[] = [];
  const ontem = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  if (!asaas.isConfigured()) problemas.push("PAGAMENTOS FORA DO AR: chave do Asaas não configurada.");
  else if (asaas.IS_SANDBOX && process.env.VERCEL_ENV === "production") problemas.push("PAGAMENTOS EM MODO DE TESTE: nenhuma cobrança é real.");
  else {
    try {
      await asaas.getMunicipalServices();
    } catch (e) {
      problemas.push(`ASAAS NÃO RESPONDE: ${(e as Error).message.slice(0, 160)}`);
    }
  }

  const { count: contatos } = await admin.from("leads_empresariais" as never).select("id", { count: "exact", head: true }).eq("status", "novo").lt("created_at", ontem);
  if (contatos) problemas.push(`${contatos} contato(s) do site sem resposta há mais de 1 dia.`);

  const { count: naoPagas } = await admin.from("cobrancas").select("id", { count: "exact", head: true }).eq("origem", "checkout_publico").eq("status", "pending").gte("created_at", ontem);
  if (naoPagas) problemas.push(`${naoPagas} cobrança(s) do site sem pagamento nas últimas 24h — vale chamar.`);

  const { count: erros } = await admin.from("app_erros").select("id", { count: "exact", head: true }).eq("severidade", "critico").is("resolvido_em", null).gte("ultimo_em", ontem);
  if (erros) problemas.push(`${erros} erro(s) crítico(s) nas últimas 24h.`);

  if (problemas.length) await alertarEquipe(admin, "Checagem diária: atenção", problemas);
  return { saudeProblemas: problemas.length };
}
