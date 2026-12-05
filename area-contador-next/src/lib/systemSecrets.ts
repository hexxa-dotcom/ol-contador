import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { FuncaoIa } from "@/lib/modelosIa";

type Admin = SupabaseClient<Database>;

// AES-256-GCM com domínio separado do Cofre gov.br (mesma chave raiz
// GOVBR_VAULT_KEY, mas hash com prefixo diferente — comprometer um domínio
// não expõe o outro). Guarda chaves de API editáveis pela UI, com fallback
// pra variável de ambiente quando não houver nada no banco: isso permite
// migrar aos poucos sem quebrar o que já está configurado na Vercel.
function chaveMestra(): Buffer {
  const segredo = process.env.GOVBR_VAULT_KEY;
  if (!segredo) throw new Error("vault_key_not_configured");
  return createHash("sha256").update(`ola-contador:system-secrets:v1:${segredo}`).digest();
}

function cifrar(texto: string): { ciphertext: string; iv: string; auth_tag: string } {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", chaveMestra(), iv);
  const ciphertext = Buffer.concat([cipher.update(texto, "utf8"), cipher.final()]);
  return { ciphertext: ciphertext.toString("base64"), iv: iv.toString("base64"), auth_tag: cipher.getAuthTag().toString("base64") };
}

function decifrar(row: { ciphertext: string; iv: string; auth_tag: string }): string {
  const decipher = createDecipheriv("aes-256-gcm", chaveMestra(), Buffer.from(row.iv, "base64"));
  decipher.setAuthTag(Buffer.from(row.auth_tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(row.ciphertext, "base64")), decipher.final()]).toString("utf8");
}

export type ChaveEditavel = {
  chave: string;
  label: string;
  grupo: string;
  nota?: string;
  testavel?: boolean;
};

// Só entram aqui as chaves que algum lib/*.ts já sabe ler do banco primeiro
// (ver getSystemSecret nos pontos de uso). Adicionar uma linha aqui sem
// mudar o lib correspondente só cadastra a chave — não muda o comportamento
// de nada até o código que consome ela ser adaptado. `testavel` liga o botão
// "Testar chave" (chama a API do provedor de verdade); só faz sentido pra
// chaves de acesso, não pra nomes de modelo.
export const CHAVES_EDITAVEIS: ChaveEditavel[] = [
  { chave: "OPENROUTER_API_KEY", label: "Chave do OpenRouter (principal)", grupo: "Inteligência Artificial", nota: "Usada em toda a IA: chat do site, Copiloto, leitura de documentos, áudio e skills.", testavel: true },
  { chave: "OPENROUTER_API_KEY_SITE", label: "Chave só do chat do site (opcional)", grupo: "Inteligência Artificial", nota: "Se quiser separar o atendimento do site em outra chave, por exemplo uma sem créditos para modelos gratuitos. Em branco, usa a principal.", testavel: true },
  {
    chave: "NEXT_PUBLIC_GA_MEASUREMENT_ID",
    label: "Google Analytics 4 (Measurement ID)",
    grupo: "Marketing & Analytics",
    nota: "Formato G-XXXXXXXXXX. Não é segredo — aparece no código-fonte público do site — mas fica aqui pra trocar sem precisar mexer nas variáveis de ambiente da Vercel.",
  },
];

// Modelo escolhido para cada função. Não é segredo, por isso fica em `configuracoes`.
const CONFIG_MODELOS = "ia_modelos";
export type ModelosIa = Partial<Record<FuncaoIa, string>>;

export async function getModelosIa(admin: Admin): Promise<ModelosIa> {
  const { data } = await admin.from("configuracoes").select("valor").eq("chave", CONFIG_MODELOS).maybeSingle();
  return (data?.valor as ModelosIa) || {};
}

export async function setModeloIa(admin: Admin, funcao: FuncaoIa, modelo: string): Promise<void> {
  const proximo = { ...(await getModelosIa(admin)), [funcao]: modelo };
  const { error } = await admin
    .from("configuracoes")
    .upsert({ chave: CONFIG_MODELOS, valor: proximo as never, updated_at: new Date().toISOString() });
  if (error) throw error;
}

export async function getSystemSecret(admin: Admin, chave: string): Promise<string | null> {
  const { data } = await admin.from("chaves_sistema").select("ciphertext,iv,auth_tag").eq("chave", chave).maybeSingle();
  if (data?.ciphertext && data.iv && data.auth_tag) {
    try {
      return decifrar(data as { ciphertext: string; iv: string; auth_tag: string });
    } catch {
      /* chave raiz mudou ou dado corrompido — cai pro env abaixo */
    }
  }
  return process.env[chave] || null;
}

export async function setSystemSecret(admin: Admin, chave: string, valor: string, atorId: string): Promise<void> {
  const enc = cifrar(valor);
  const { error } = await admin
    .from("chaves_sistema")
    .upsert({ chave, ...enc, atualizado_em: new Date().toISOString(), atualizado_por: atorId });
  if (error) throw error;
}

export async function clearSystemSecret(admin: Admin, chave: string): Promise<void> {
  const { error } = await admin.from("chaves_sistema").delete().eq("chave", chave);
  if (error) throw error;
}

// Chama a API do provedor de verdade com a chave informada, pra confirmar que
// ela autentica antes (ou depois) de salvar — colar uma chave errada só se
// revelaria no próximo atendimento sem isso.
export async function testarChave(chave: string, valor: string): Promise<{ ok: boolean; detail?: string }> {
  const endpoints: Record<string, { url: string; headers: (v: string) => Record<string, string> }> = {
    // /models do OpenRouter é público e responde 200 mesmo com chave inválida
    // (chega a ignorar o header) — /key exige autenticação de verdade.
    OPENROUTER_API_KEY: { url: "https://openrouter.ai/api/v1/key", headers: (v) => ({ Authorization: `Bearer ${v}` }) },
    OPENROUTER_API_KEY_SITE: { url: "https://openrouter.ai/api/v1/key", headers: (v) => ({ Authorization: `Bearer ${v}` }) },
  };
  const endpoint = endpoints[chave];
  if (!endpoint) return { ok: false, detail: "Essa chave não tem um teste automático — verifique manualmente." };
  try {
    const res = await fetch(endpoint.url, { headers: endpoint.headers(valor), signal: AbortSignal.timeout(10000) });
    if (res.ok) return { ok: true };
    const data = await res.json().catch(() => ({}));
    return { ok: false, detail: data?.error?.message || `${res.status} ${res.statusText}` };
  } catch (e) {
    return { ok: false, detail: e instanceof Error ? e.message : "Falha de rede ao testar." };
  }
}

// Metadados do certificado digital do SERPRO (não é segredo — só a data de
// validade e o titular, pra mostrar aviso de vencimento na tela sem precisar
// descriptografar o certificado toda vez). PEM/chave em si ficam em
// `chaves_sistema` via set/getSystemSecret, como qualquer outra chave.
export type SerproCertificadoMeta = {
  validoDesde: string;
  validoAte: string;
  titular: string;
  atualizadoEm: string;
  atualizadoPor: string;
};

const CONFIG_SERPRO_CERT_META = "serpro_certificado_meta";

export async function getSerproCertificadoMeta(admin: Admin): Promise<SerproCertificadoMeta | null> {
  const { data } = await admin.from("configuracoes").select("valor").eq("chave", CONFIG_SERPRO_CERT_META).maybeSingle();
  return (data?.valor as SerproCertificadoMeta) || null;
}

export async function setSerproCertificadoMeta(admin: Admin, meta: SerproCertificadoMeta): Promise<void> {
  const { error } = await admin
    .from("configuracoes")
    .upsert({ chave: CONFIG_SERPRO_CERT_META, valor: meta as never, updated_at: new Date().toISOString() });
  if (error) throw error;
}

export async function listSystemSecretsStatus(admin: Admin): Promise<Record<string, { origem: "banco" | "ambiente" | "nenhuma"; atualizadoEm: string | null }>> {
  const { data } = await admin.from("chaves_sistema").select("chave,atualizado_em");
  const noBanco = new Map((data || []).map((row) => [row.chave, row.atualizado_em]));
  const status: Record<string, { origem: "banco" | "ambiente" | "nenhuma"; atualizadoEm: string | null }> = {};
  for (const item of CHAVES_EDITAVEIS) {
    if (noBanco.has(item.chave)) status[item.chave] = { origem: "banco", atualizadoEm: noBanco.get(item.chave) || null };
    else if (process.env[item.chave]) status[item.chave] = { origem: "ambiente", atualizadoEm: null };
    else status[item.chave] = { origem: "nenhuma", atualizadoEm: null };
  }
  return status;
}
