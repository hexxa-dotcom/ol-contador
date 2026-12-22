import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { checarRateLimit } from "@/lib/rateLimit";
import { chatCompletion, isConfigured } from "@/lib/ia";
import { registrarErro } from "@/lib/observability";
import { clienteSemResposta, instrucoes, omitirNumeros, RESPOSTA_CLIENTE_ESPERANDO, prometeuEquipe, MARCA_EQUIPE, PRECOS_PADRAO, type FalaChat, type PrecosPlanos } from "@/lib/atendente";
import { opcoesDeReserva, OPCOES_GERAIS, pedidoDeCorrecao, pedidoDeOpcoes, problemasDa, RESPOSTA_CONFIRMAR, semGenero, separarOpcoes, temDadoSemFonte } from "@/lib/revisar-resposta";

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
    if (clienteSemResposta(conversa.at(-1)!.texto)) return NextResponse.json({ resposta: RESPOSTA_CLIENTE_ESPERANDO, equipe: true, opcoes: [] });
    const inicio = Date.now();
    const sistema = instrucoes(conversa, await precos(admin));
    const mensagens = [
      { role: "system" as const, content: sistema },
      ...conversa.map((f) => ({ role: f.de === "pessoa" ? ("user" as const) : ("assistant" as const), content: f.texto })),
    ];
    const material = `${sistema}\n${conversa.map((f) => f.texto).join("\n")}`;
    let bruta = await chatCompletion(admin, mensagens, { temperature: 0.3, maxTokens: 500, funcao: "site" });
    let { texto, opcoes } = separarOpcoes(bruta);
    texto = semGenero(texto);
    // Lei, valor ou página que não está no material conferido: ela refaz uma vez, se der tempo.
    const problemas = problemasDa(texto, material);
    if (problemas.length && Date.now() - inicio < 10000) {
      const outra = await chatCompletion(
        admin,
        [...mensagens, { role: "assistant" as const, content: bruta }, { role: "user" as const, content: pedidoDeCorrecao(problemas) }],
        { temperature: 0.1, maxTokens: 500, funcao: "site" },
      ).catch(() => "");
      const nova = separarOpcoes(outra);
      nova.texto = semGenero(nova.texto);
      if (nova.texto && problemasDa(nova.texto, material).length < problemas.length) {
        bruta = outra;
        texto = nova.texto;
        opcoes = nova.opcoes;
      }
    }
    if (temDadoSemFonte(problemasDa(texto, material))) {
      texto = RESPOSTA_CONFIRMAR;
      opcoes = [];
    }
    const equipe = texto.includes(MARCA_EQUIPE) || prometeuEquipe(texto);
    // Sem botões: os da situação ou, com tempo, um pedido curto só para eles.
    if (!equipe && !opcoes.length) opcoes = opcoesDeReserva(texto);
    if (!equipe && !opcoes.length && Date.now() - inicio < 12000) {
      const linha = await chatCompletion(admin, [{ role: "user", content: pedidoDeOpcoes(texto) }], { temperature: 0.2, maxTokens: 80, funcao: "site" }).catch(() => "");
      opcoes = separarOpcoes(linha).opcoes;
    }
    if (!opcoes.length) opcoes = OPCOES_GERAIS;
    // O link da página aparece como "ver página": o endereço completo sobraria
    // como texto colado ("https://olacontador.com.brver página").
    const limpa = texto
      .split(MARCA_EQUIPE).join("")
      .replace(/\*\*/g, "")
      .replace(/https?:\/\/(?:www\.)?olacontador\.com\.br(?=\/)/gi, "")
      .trim();
    // A IA insiste em abrir com "Entendi..." e a conversa fica repetitiva: sai a abertura curta
    // ("Entendi, é uma empresa."), ou só a palavra quando a frase é longa.
    const semAbertura = limpa
      .replace(/^(Entendi|Entendo|Certo|Perfeito|Ótimo|Beleza)\b[^.!?\n]{0,60}[.!]\s+/i, "")
      .replace(/^(Entendi|Entendo|Certo|Perfeito|Ótimo|Beleza)\b[,!.]?\s+(que\s+)?/i, "");
    const resposta = semAbertura ? semAbertura.charAt(0).toUpperCase() + semAbertura.slice(1) : limpa;
    if (!resposta) return NextResponse.json({ error: "ia_indisponivel" }, { status: 502 });
    return NextResponse.json({ resposta, equipe, opcoes: equipe ? [] : opcoes });
  } catch (e) {
    await registrarErro(admin, { origem: "api/chat-site", codigo: "ia_falhou", mensagem: (e as Error).message, rota: "/api/chat-site", severidade: "erro" });
    return NextResponse.json({ error: "ia_indisponivel" }, { status: 502 });
  }
}
