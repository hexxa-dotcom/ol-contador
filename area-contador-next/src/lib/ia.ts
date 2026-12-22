// Integração de IA — porte 1:1 de api/_lib/ia.js. A chave nunca vai pro
// navegador; toda chamada roda no servidor.
import type { SupabaseClient } from "@supabase/supabase-js";
import { getModelosIa, getSystemSecret } from "@/lib/systemSecrets";
import { MODELO_PADRAO, type FuncaoIa } from "@/lib/modelosIa";

type Admin = SupabaseClient;

const OPENROUTER = "https://openrouter.ai/api/v1";
const GROQ = "https://api.groq.com/openai/v1";

type Alvo = { nome: "openrouter" | "groq"; baseURL: string; key: string; model: string };

// Toda a IA passa pelo OpenRouter. A lista traz o modelo escolhido para a
// função e, como reserva, o modelo padrão com a chave principal. Chaves e
// modelos são lidos a cada chamada: trocar no painel vale na hora.
async function listarAlvos(admin: Admin, funcao: FuncaoIa): Promise<Alvo[]> {
  const [principal, doSite, modelos, groqKey, groqModel, groqVisionModel] = await Promise.all([
    getSystemSecret(admin, "OPENROUTER_API_KEY"),
    funcao === "site" ? getSystemSecret(admin, "OPENROUTER_API_KEY_SITE") : null,
    getModelosIa(admin),
    getSystemSecret(admin, "GROQ_API_KEY"),
    getSystemSecret(admin, "GROQ_MODEL"),
    getSystemSecret(admin, "GROQ_VISION_MODEL"),
  ]);
  const chave = doSite || principal;
  if (chave) {
    const escolhido: Alvo = { nome: "openrouter", baseURL: OPENROUTER, key: chave, model: modelos[funcao] || MODELO_PADRAO };
    const reserva: Alvo = { nome: "openrouter", baseURL: OPENROUTER, key: principal || chave, model: MODELO_PADRAO };
    const igual = reserva.key === escolhido.key && reserva.model === escolhido.model;
    return igual ? [escolhido] : [escolhido, reserva];
  }
  // Transição: enquanto nenhuma chave do OpenRouter estiver salva, a Groq segue
  // respondendo como antes, para o chat não sair do ar. Remover depois.
  if (!groqKey) return [];
  const model = funcao === "documentos" ? groqVisionModel || "qwen/qwen3.8-27b" : groqModel || "openai/gpt-oss-120b";
  return [{ nome: "groq", baseURL: GROQ, key: groqKey, model }];
}

export async function isConfigured(admin: Admin, funcao: FuncaoIa = "copiloto"): Promise<boolean> {
  return (await listarAlvos(admin, funcao)).length > 0;
}

// O "raciocínio" interno consome o limite de tokens e a resposta pode vir vazia:
// desligado nos modelos diretos, baixo e com folga nos demais. As conversas falam da
// vida fiscal das pessoas, então só provedores que não guardam nem treinam.
function corpoDaChamada(alvo: Alvo, maxTokens: number) {
  if (alvo.nome === "groq") return { model: alvo.model, max_tokens: maxTokens, reasoning_effort: "low" };
  // O DeepSeek Flash pensando gastava o limite e voltava vazio em metade das perguntas de preço.
  const direto = alvo.model === MODELO_PADRAO || alvo.model.startsWith("deepseek/deepseek-v4.1-flash");
  return {
    model: alvo.model,
    max_tokens: direto ? maxTokens : maxTokens + 1000,
    reasoning: { effort: direto ? "none" : "low" },
    provider: { data_collection: "deny" },
  };
}

class IaError extends Error {
  code?: string;
  status?: number;
}

// Transcrição de áudio (cliente/equipe grava por voz e a mensagem também vira
// texto pesquisável no chat), com o Whisper. Sem chave, devolve null e o áudio
// segue sem transcrição.
export async function transcreverAudio(admin: Admin, audio: Buffer, mimeType: string, fileName: string): Promise<string | null> {
  const openrouterKey = await getSystemSecret(admin, "OPENROUTER_API_KEY");
  const key = openrouterKey || (await getSystemSecret(admin, "GROQ_API_KEY"));
  if (!key) return null;
  try {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(audio)], { type: mimeType || "audio/webm" }), fileName);
    form.append("model", openrouterKey ? "openai/whisper-large-v3" : "whisper-large-v3");
    form.append("language", "pt");
    form.append("response_format", "json");
    const res = await fetch(`${openrouterKey ? OPENROUTER : GROQ}/audio/transcriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: form,
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { text?: string };
    return data.text?.trim() || null;
  } catch {
    return null;
  }
}

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
export type ClienteContexto = {
  name: string;
  taxType?: string | null;
  diagnosis?: string | null;
  treatment?: string | null;
  messages: { sender: string; text?: string | null }[];
};

type Mensagem = ChatMessage | { role: "user"; content: ({ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } })[] };

// Tenta o modelo escolhido e, se ele falhar, a reserva. O prazo total cabe no
// limite da função (30s).
async function completar(admin: Admin, funcao: FuncaoIa, messages: Mensagem[], maxTokens: number, temperature?: number): Promise<string> {
  const tentativas = await listarAlvos(admin, funcao);
  if (!tentativas.length) {
    const err = new IaError("ia_not_configured");
    err.code = "ia_not_configured";
    throw err;
  }
  const limite = Date.now() + 25000;
  let falha: unknown;
  for (const [i, alvo] of tentativas.entries()) {
    const restante = limite - Date.now();
    if (restante < 3000) break;
    const ultima = i === tentativas.length - 1;
    try {
      const res = await fetch(`${alvo.baseURL}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${alvo.key}`, "Content-Type": "application/json", "X-Title": "Ola Contador" },
        body: JSON.stringify({ ...corpoDaChamada(alvo, maxTokens), messages, temperature }),
        signal: AbortSignal.timeout(ultima ? restante : Math.min(restante, funcao === "site" ? 8000 : 15000)),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new IaError(`ia_error (${alvo.model}): ${data?.error?.message || res.statusText}`);
        err.status = res.status;
        throw err;
      }
      const texto: string = data?.choices?.[0]?.message?.content || "";
      if (texto || ultima) return texto;
      falha = new IaError(`ia_error (${alvo.model}): resposta vazia`);
    } catch (e) {
      falha = e;
    }
    if (!ultima) console.warn("Modelo de IA falhou, tentando a reserva:", (falha as Error).message);
  }
  throw falha ?? new IaError("ia_error: sem tempo para tentar");
}

export async function chatCompletion(
  admin: Admin,
  messages: ChatMessage[],
  { temperature = 0.3, maxTokens = 700, funcao = "copiloto" }: { temperature?: number; maxTokens?: number; funcao?: FuncaoIa } = {}
): Promise<string> {
  return completar(admin, funcao, messages, maxTokens, temperature);
}

export function historyToText(messages: ClienteContexto["messages"]): string {
  const nome: Record<string, string> = { client: "Cliente", agent: "Contador", system: "Sistema" };
  return (messages || [])
    .filter((m) => m.text)
    .map((m) => `${nome[m.sender] || m.sender}: ${m.text}`)
    .join("\n");
}

export const PERSONA = `Você é o assistente de IA de um escritório de contabilidade brasileiro (plataforma "Olá, Contador").
Você auxilia o CONTADOR (não o cliente) durante o atendimento. Seja técnico, objetivo e correto quanto à legislação
fiscal brasileira (Receita Federal, Simples Nacional, MEI, IRPF, ganho de capital). Não invente valores.
Responda em português do Brasil.`;

function extrairJson<T>(raw: string, fallback: T): T {
  try {
    const match = raw.match(/\{[\s\S]*\}/);
    return JSON.parse(match ? match[0] : raw);
  } catch {
    return fallback;
  }
}

// Assistente do contador via WhatsApp — recebe a pergunta + um resumo em
// texto da base (clientes, agenda, Express pendente) e responde de forma
// curta, adequada pra WhatsApp (sem markdown elaborado).
export async function responderAssistenteAdmin(admin: Admin, pergunta: string, contextoSistema: string): Promise<string> {
  return chatCompletion(
    admin,
    [
      {
        role: "system",
        content:
          PERSONA +
          "\n\nVocê está respondendo pelo WhatsApp do contador (não é o cliente falando). Seja direto e conciso — poucas frases, sem markdown elaborado (pode usar *negrito* e listas simples com \"-\"). Use os dados do sistema abaixo pra responder; se a informação não estiver lá, diga que não encontrou — nunca invente nome, valor ou status de cliente.",
      },
      { role: "user", content: `Dados do sistema:\n${contextoSistema}\n\nPergunta do contador: ${pergunta}` },
    ],
    { temperature: 0.2, maxTokens: 500 }
  );
}

export type SugestaoDiagnostico = { diagnosis: string; treatment: string };

export async function sugerirDiagnostico(admin: Admin, cliente: ClienteContexto): Promise<SugestaoDiagnostico> {
  const raw = await chatCompletion(
    admin,
    [
      { role: "system", content: PERSONA },
      {
        role: "user",
        content:
          `A partir da conversa abaixo, proponha o Diagnóstico Fiscal e o Tratamento (passos numerados) para a Receita Fiscal.\n` +
          `Responda APENAS um JSON válido, sem markdown, no formato:\n` +
          `{"diagnosis": "resumo do diagnóstico em uma linha", "treatment": "1. passo\\n2. passo\\n3. passo"}\n\n` +
          `Cliente: ${cliente.name} | Tipo: ${cliente.taxType || "-"}\n` +
          `Conversa:\n${historyToText(cliente.messages)}`,
      },
    ],
    { temperature: 0.2, maxTokens: 500 }
  );
  return extrairJson(raw, { diagnosis: "", treatment: raw });
}

export type RelatorioCliente = {
  titulo: string;
  problema: string;
  solucao: string;
  oqueFeito: string;
  comoFeito: string;
  entregas: string;
  pendencias: string;
  responsavelProximoPasso: string;
  prazoProximoPasso: string;
};

export async function gerarRelatorioCliente(
  admin: Admin,
  cliente: ClienteContexto,
  { tipoRelatorio = "atendimento" }: { tipoRelatorio?: "atendimento" | "pendencias" } = {}
): Promise<RelatorioCliente> {
  const relatorioPendencias = tipoRelatorio === "pendencias";
  const instrucaoTipo = relatorioPendencias
    ? `Produza um RELATÓRIO DE PENDÊNCIAS conciso. Declare que a análise se baseia no Relatório de Pendências da Receita Federal e nas demais evidências levantadas. Liste somente pendências efetivamente identificadas, as evidências analisadas, a conclusão técnica e orientações de regularização. Não atribua responsabilidade nem invente prazos.`
    : `Produza um RELATÓRIO DE ATENDIMENTO de uma única página, destinado a atestar o que ocorreu e como o caso foi resolvido. Limite-se à descrição objetiva do caso, às providências realizadas e à resolução. Não mencione pendências, responsáveis, prazos, próximos passos ou arquivos entregues.`;
  const raw = await chatCompletion(
    admin,
    [
      { role: "system", content: PERSONA },
      {
        role: "user",
        content:
          `Com base na conversa e no diagnóstico, escreva um RELATÓRIO DE ATENDIMENTO para ENTREGAR AO CLIENTE ` +
          `(pessoa leiga). Linguagem clara, acolhedora e sem jargão — quando um termo técnico for inevitável, ` +
          `explique em uma frase. Não invente valores nem prazos que não estejam na conversa. Fale do caso na ` +
          `terceira pessoa ("o cliente", "sua declaração"). ${instrucaoTipo}\n\n` +
          `Responda APENAS um JSON válido, sem markdown, no formato:\n` +
          `{"titulo":"título curto do atendimento, ex.: Regularização de Malha Fina 2024",` +
          `"problema":"qual era o problema do cliente, 1-2 frases",` +
          `"solucao":"o resultado obtido, a conclusão ou a orientação efetivamente fornecida, 1-2 frases",` +
          `"oqueFeito":"o que foi feito, em itens separados por \\n começando com '- '",` +
          `"comoFeito":"orientações para regularização, em itens por \\n, somente no relatório de pendências; vazio no relatório de atendimento",` +
          `"entregas":"sempre vazio",` +
          `"pendencias":"itens efetivamente identificados, separados por \\n, somente no relatório de pendências; vazio no relatório de atendimento",` +
          `"responsavelProximoPasso":"sempre vazio",` +
          `"prazoProximoPasso":"sempre vazio"}\n\n` +
          `Cliente: ${cliente.name} | Tipo: ${cliente.taxType || "-"}\n` +
          `Diagnóstico do contador: ${cliente.diagnosis || "(vazio)"}\n` +
          `Tratamento/prescrição: ${cliente.treatment || "(vazio)"}\n` +
          `Conversa:\n${historyToText(cliente.messages)}`,
      },
    ],
    { temperature: 0.3, maxTokens: 700 }
  );
  return extrairJson(raw, {
    titulo: "",
    problema: raw,
    solucao: "",
    oqueFeito: "",
    comoFeito: "",
    entregas: "",
    pendencias: "",
    responsavelProximoPasso: "",
    prazoProximoPasso: "",
  });
}

export async function chatVision(
  admin: Admin,
  promptText: string,
  imageDataUrl: string,
  { maxTokens = 700 }: { maxTokens?: number } = {}
): Promise<string> {
  return completar(
    admin,
    "documentos",
    [
      { role: "system", content: PERSONA },
      {
        role: "user",
        content: [
          { type: "text", text: promptText },
          { type: "image_url", image_url: { url: imageDataUrl } },
        ],
      },
    ],
    maxTokens
  );
}

const PROMPT_DOC = `Analise este documento fiscal brasileiro (ex.: intimação da Receita, DARF, DAS, extrato, comprovante).
Responda APENAS um JSON válido, sem markdown, no formato:
{"tipo":"tipo do documento","resumo":"o que é e o que exige, em 1-2 linhas","diagnostico":"problema fiscal identificado","dados":"campos-chave extraídos (valores, datas, códigos, competência)"}`;

export async function extrairTextoPDF(buffer: Buffer): Promise<string> {
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: buffer });
  const result = await parser.getText();
  return result.text || "";
}

export type AnaliseDocumento = { tipo: string; resumo: string; diagnostico: string; dados: string };

export async function analisarDocumento(admin: Admin, buffer: Buffer, mime: string | null): Promise<AnaliseDocumento> {
  let raw: string;
  if (mime && mime.startsWith("image/")) {
    const dataUrl = `data:${mime};base64,${buffer.toString("base64")}`;
    raw = await chatVision(admin, PROMPT_DOC, dataUrl, { maxTokens: 600 });
  } else if (mime === "application/pdf") {
    let texto = "";
    try {
      texto = (await extrairTextoPDF(buffer)).slice(0, 8000);
    } catch {
      return { tipo: "PDF", resumo: "Não consegui extrair o texto deste PDF automaticamente.", diagnostico: "", dados: "" };
    }
    raw = await chatCompletion(
      admin,
      [
        { role: "system", content: PERSONA },
        { role: "user", content: `${PROMPT_DOC}\n\nConteúdo extraído do PDF:\n${texto}` },
      ],
      { temperature: 0.2, maxTokens: 600, funcao: "documentos" }
    );
  } else {
    return { tipo: "Desconhecido", resumo: "Formato não suportado para leitura automática (envie imagem ou PDF).", diagnostico: "", dados: "" };
  }
  return extrairJson(raw, { tipo: "", resumo: raw, diagnostico: "", dados: "" });
}

// O mesmo modelo de sempre (text-embedding-3-small), agora pelo OpenRouter:
// trocar de modelo invalidaria os PDFs já indexados.
async function alvoEmbeddings(admin: Admin) {
  const openrouter = await getSystemSecret(admin, "OPENROUTER_API_KEY");
  if (openrouter) return { url: `${OPENROUTER}/embeddings`, key: openrouter, model: "openai/text-embedding-3-small", extra: { provider: { data_collection: "deny" } } };
  const openai = await getSystemSecret(admin, "OPENAI_API_KEY");
  return openai ? { url: "https://api.openai.com/v1/embeddings", key: openai, model: "text-embedding-3-small", extra: {} } : null;
}

async function gerarEmbedding(admin: Admin, text: string): Promise<number[] | null> {
  const alvo = await alvoEmbeddings(admin);
  if (!alvo) return null;
  try {
    const res = await fetch(alvo.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${alvo.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: alvo.model, input: text, ...alvo.extra }),
      signal: AbortSignal.timeout(20000),
    });
    const data = await res.json();
    return data?.data?.[0]?.embedding || null;
  } catch (e) {
    console.error("Embedding error", e);
    return null;
  }
}

// skills_embeddings ainda não está nos tipos gerados do Supabase (nunca foi
// consultada do lado Next antes) — usamos o client admin sem o generic
// Database só nesta função, igual ao legado, que usa um client próprio aqui.
export async function uploadSkillPDF(
  admin: SupabaseClient,
  skillName: string,
  base64: string
): Promise<{ success: true; chunksProcessed: number }> {
  if (!skillName || !base64) throw new Error("Faltam parâmetros.");
  if (!(await alvoEmbeddings(admin))) {
    const e = new IaError("embeddings_sem_chave");
    e.code = "ia_not_configured";
    throw e;
  }

  const buffer = Buffer.from(base64.split(",")[1] || base64, "base64");
  const text = await extrairTextoPDF(buffer);
  if (text.length < 50) throw new Error("PDF sem texto legível.");

  const paragraphs = text.split(/\n\s*\n/);
  const chunks: string[] = [];
  let currentChunk = "";
  for (const p of paragraphs) {
    if (currentChunk.length + p.length > 1200 && currentChunk.length > 0) {
      chunks.push(currentChunk.trim());
      currentChunk = "";
    }
    currentChunk += p + "\n\n";
  }
  if (currentChunk.trim().length > 0) chunks.push(currentChunk.trim());

  let successCount = 0;
  for (const chunk of chunks) {
    if (chunk.length < 50) continue;
    const embedding = await gerarEmbedding(admin, chunk);
    if (embedding) {
      await admin.from("skills_embeddings").insert({ skill_name: skillName, chunk_text: chunk, embedding });
      successCount++;
    }
  }
  return { success: true, chunksProcessed: successCount };
}

// Busca por similaridade nos PDFs indexados (skills_embeddings via
// match_skills) — porte 1:1 de getRagContext em api/_lib/ia.js. skillName
// filtra pela mesma categoria usada no upload (ex.: o taxType do cliente).
export async function getRagContext(skillName: string | null | undefined, query: string, admin: SupabaseClient): Promise<string> {
  if (!skillName) return "";
  const embedding = await gerarEmbedding(admin, query);
  if (!embedding) return "";

  const { data, error } = await admin.rpc("match_skills", {
    query_embedding: embedding,
    match_threshold: 0.1,
    match_count: 5,
    skill_filter: skillName,
  });
  if (error || !data || !data.length) return "";
  return (data as { chunk_text: string }[]).map((d) => d.chunk_text).join("\n\n");
}
