import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { checarRateLimit } from "@/lib/rateLimit";
import { chatCompletion, isConfigured } from "@/lib/ia";
import { registrarErro } from "@/lib/observability";
import { instrucoes, omitirNumeros, prometeuEquipe, MARCA_EQUIPE, MARCA_OPCOES, OPCOES_EQUIPE, PRECOS_PADRAO, type FalaChat, type PrecosPlanos } from "@/lib/atendente";

export const runtime = "nodejs";
export const maxDuration = 30;

async function precos(admin: NonNullable<ReturnType<typeof adminClient>>): Promise<PrecosPlanos> {
  const { data } = await admin.from("servicos").select("id,price_cents,price_agendado_cents").in("id", ["pf", "pj-atendimento", "consulta"]);
  const de = (id: string) => (data || []).find((s) => s.id === id);
  return {
    pf: de("pf")?.price_cents ?? PRECOS_PADRAO.pf,
    pfHorario: de("pf")?.price_agendado_cents ?? PRECOS_PADRAO.pfHorario,
    mei: de("pj-atendimento")?.price_cents ?? PRECOS_PADRAO.mei,
    meiHorario: de("pj-atendimento")?.price_agendado_cents ?? PRECOS_PADRAO.meiHorario,
    empresas: de("consulta")?.price_cents ?? PRECOS_PADRAO.empresas,
  };
}

// POST /api/chat-site — primeiro atendimento automático, público. Não grava a
// conversa: ela só é salva se a pessoa pedir resposta da equipe.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { conversa?: FalaChat[] } | null;
  const conversa = (Array.isArray(body?.conversa) ? body.conversa : [])
    .filter((f) => (f?.de === "pessoa" || f?.de === "atendente") && typeof f.texto === "string" && f.texto.trim())
    .slice(-10)
    .map((f) => ({ de: f.de, texto: omitirNumeros(f.texto.trim().slice(0, 600)) }));
  if (conversa.at(-1)?.de !== "pessoa") return NextResponse.json({ error: "invalid_params" }, { status: 400 });

  const admin = adminClient();
  if (!admin) return NextResponse.json({ error: "ia_indisponivel" }, { status: 503 });
  // A Clara do Chatwoot vem sempre do mesmo endereço, com a chave combinada:
  // tem o próprio teto diário. Os visitantes do site seguem com o limite por pessoa.
  const chave = process.env.CLARA_CHAVE;
  const doChatwoot = Boolean(chave) && request.headers.get("x-clara-chave") === chave;
  const liberado = doChatwoot
    ? await checarRateLimit(admin, request, "chat-chatwoot-dia", 1500, 24 * 60)
    : (await checarRateLimit(admin, request, "chat-site", 20, 15)) && (await checarRateLimit(admin, request, "chat-site-dia", 60, 24 * 60));
  if (!liberado) {
    return NextResponse.json({ error: "muitas_tentativas" }, { status: 429 });
  }

  try {
    if (!(await isConfigured(admin, "site"))) return NextResponse.json({ error: "ia_indisponivel" }, { status: 503 });
    const bruta = await chatCompletion(
      admin,
      [
        { role: "system", content: instrucoes(conversa, await precos(admin)) },
        ...conversa.map((f) => ({ role: f.de === "pessoa" ? ("user" as const) : ("assistant" as const), content: f.texto })),
      ],
      { temperature: 0.3, maxTokens: 500, funcao: "site" },
    );
    // Respostas rápidas: a última linha "OPCOES: a | b | c" vira botões no WhatsApp e sai do texto.
    const achou = bruta.match(new RegExp(`\\n?\\s*${MARCA_OPCOES}([^\\n]*)\\s*$`));
    const opcoes = achou ? achou[1].split("|").map((o) => o.trim()).filter((o) => o && o.length <= 20).slice(0, 3) : [];
    const equipe = bruta.includes(MARCA_EQUIPE) || prometeuEquipe(bruta);
    // Ao oferecer a equipe a IA às vezes esquece os botões: aqui eles entram sempre.
    if (!opcoes.length && bruta.includes("?") && /equipe/i.test(bruta) && /24 horas/i.test(bruta)) opcoes.push(...OPCOES_EQUIPE);
    // O link da página aparece como "ver página": o endereço completo sobraria
    // como texto colado ("https://olacontador.com.brver página").
    const limpa = bruta
      .replace(new RegExp(`\\n?\\s*${MARCA_OPCOES}[^\\n]*\\s*$`), "")
      .split(MARCA_EQUIPE).join("")
      .replace(/\*\*/g, "")
      .replace(/https?:\/\/(?:www\.)?olacontador\.com\.br(?=\/)/gi, "")
      .trim();
    // A IA insiste em abrir com "Entendi..." e a conversa fica repetitiva: sai a abertura curta
    // ("Entendi, é uma empresa."), ou só a palavra quando a frase é longa.
    const semAbertura = limpa
      .replace(/^(Entendi|Entendo|Certo|Perfeito|Ótimo|Beleza)\b[^.!?\n]{0,60}[.!]\s+/i, "")
      .replace(/^(Entendi|Entendo|Certo|Perfeito|Ótimo|Beleza)\b[,!.]?\s+(que\s+)?/i, "")
      // Não se sabe se é homem ou mulher: "Pode ficar tranquilo que a baixa..." vira "A baixa...".
      .replace(/^Pode ficar tranquil[oa],?\s+(que\s+|porque\s+)?/i, "");
    const resposta = semAbertura ? semAbertura.charAt(0).toUpperCase() + semAbertura.slice(1) : limpa;
    if (!resposta) return NextResponse.json({ error: "ia_indisponivel" }, { status: 502 });
    return NextResponse.json({ resposta, equipe, opcoes: equipe ? [] : opcoes });
  } catch (e) {
    await registrarErro(admin, { origem: "api/chat-site", codigo: "ia_falhou", mensagem: (e as Error).message, rota: "/api/chat-site", severidade: "erro" });
    return NextResponse.json({ error: "ia_indisponivel" }, { status: 502 });
  }
}
