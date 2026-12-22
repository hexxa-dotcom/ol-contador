// Conferência automática da resposta da Clara antes de sair. A IA erra de vez em quando:
// o que dá para consertar aqui é consertado (botões, gênero); lei, valor ou página que não
// está no material conferido volta para ela refazer.
import { MARCA_EQUIPE, MARCA_OPCOES, OPCOES_EQUIPE } from "@/lib/atendente";

const LIMITE_BOTAO = 20; // o WhatsApp não aceita botão maior
export const OPCOES_CONTRATAR = ["Quero contratar", "Como funciona?", "Falar com a equipe"];
export const OPCOES_ASSUNTO = ["Imposto de renda", "MEI", "Empresa (CNPJ)"];
export const OPCOES_GERAIS = ["Quanto custa?", "Como funciona?", "Falar com a equipe"];

const RE_LINHA_OPCOES = /^[ \t>*_-]*op[cç][oõ]es[*_]*\s*:[*_]*[ \t]*(.*)$/gim;

/** Tira o detalhe entre parênteses ou depois da vírgula; se ainda não couber, o botão sai. */
function encurtar(texto: string): string {
  if (texto.length <= LIMITE_BOTAO) return texto;
  const semDetalhe = texto.replace(/\s*[(,].*$/, "").trim();
  if (semDetalhe && semDetalhe.length <= LIMITE_BOTAO) return semDetalhe;
  return ""; // cortar no meio mudava o sentido ("Preciso", "Quero ver se está")
}

/** Separa o texto dos botões, mesmo quando a linha vem com acento, negrito ou fora do fim. */
export function separarOpcoes(bruta: string): { texto: string; opcoes: string[] } {
  const linhas = [...bruta.matchAll(RE_LINHA_OPCOES)];
  const vistas = new Set<string>();
  const opcoes = (linhas.at(-1)?.[1] || "")
    .split("|")
    .map((o) => encurtar(o.replace(/^[\s"'“”*[\]-]+|[\s"'“”*[\].;,]+$/g, "")))
    .filter((o) => o.length > 1 && !vistas.has(o.toLowerCase()) && Boolean(vistas.add(o.toLowerCase())))
    .slice(0, 3);
  return { texto: bruta.replace(RE_LINHA_OPCOES, "").trim(), opcoes: opcoes.length >= 2 ? opcoes : [] };
}

/** Não se sabe se é homem ou mulher do outro lado. */
export function semGenero(texto: string): string {
  return texto
    .replace(/(^|[.!?]\s+|\n)(?:Pode ficar|Fique|Fica) tranquil[oa],?\s+(?:que|porque|pois)\s+(\S)/g, (_, antes: string, letra: string) => antes + letra.toUpperCase())
    .replace(/\b(Pode ficar|Fique|Fica) tranquil[oa]\b/g, "Não se preocupe")
    .replace(/\b(pode ficar|fique|fica) tranquil[oa]\b/g, "não se preocupe")
    .replace(/\bvocê mesm[oa]\b/g, "você")
    .replace(/\bvocê (?:é|será) avisad[oa]\b/g, "a gente te avisa")
    .replace(/\bVocê (?:é|será) avisad[oa]\b/g, "A gente te avisa")
    .replace(/\b(Seja|É) (muito )?bem[- ]vind[oa]\b/g, "Que bom ter você aqui");
}

const numero = (bruto: string, mil?: string) => Number(bruto.replace(/\./g, "").replace(",", ".")) * (mil ? 1000 : 1);
const valoresDe = (t: string) => [...t.matchAll(/R\$\s?(\d{1,3}(?:\.\d{3})+(?:,\d{2})?|\d+(?:,\d{2})?)(\s*mil\b)?/gi)].map((m) => numero(m[1], m[2]));

// Contas que ela pode fazer: anos a mais no imposto de renda (R$ 249) e no MEI (R$ 349), o Pix com 5% e as 3 parcelas.
const SOMAS = [249, 299, 349].flatMap((base) => Array.from({ length: 11 }, (_, k) => base + k * 199.2)).flatMap((v) => [v, v * 0.95, v / 3]);

/** O que está errado na resposta, escrito para a própria IA corrigir. `material` são as instruções e a conversa. */
export function problemasDa(texto: string, material: string): string[] {
  const achados: string[] = [];
  const conhecido = material.toLowerCase();
  for (const m of texto.matchAll(/(?:lei|decreto|instru[cç][aã]o normativa|resolu[cç][aã]o|portaria|medida provis[oó]ria)[^.\n]{0,60}?(\d[\d.]*\/\d{2,4})/gi))
    if (!conhecido.includes(m[1])) achados.push(`a norma ${m[1]} não está na BASE LEGAL: tire a citação`);
  for (const m of texto.matchAll(/\barts?\.?\s*(\d+(?:-[A-Z])?)/gi))
    if (!new RegExp(`\\barts?\\.?\\s[^.;\\n]{0,40}?\\b${m[1]}\\b`, "i").test(material)) achados.push(`o artigo ${m[1]} não está na BASE LEGAL: tire a citação`);
  // A pessoa escreve "95 mil" sem R$: também é valor conhecido.
  const permitidos = [...valoresDe(material), ...[...material.matchAll(/\b(\d{1,3}(?:\.\d{3})*|\d+)(\s*mil\b)?/gi)].map((m) => numero(m[1], m[2])).filter((v) => v >= 1000 && v % 1 === 0), ...SOMAS];
  const porcentagens = new Set([...material.matchAll(/(\d+(?:,\d+)?)\s?%/g)].map((m) => m[1]));
  for (const m of texto.matchAll(/(\d+(?:,\d+)?)\s?%/g)) if (!porcentagens.has(m[1])) achados.push(`o percentual ${m[1]}% não está nas informações: não diga percentual de memória, diga que a equipe confirma`);
  for (const v of valoresDe(texto)) if (!permitidos.some((p) => Math.abs(p - v) < 0.06)) achados.push(`o valor R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} não está nas informações: use só os valores informados`);
  // Vários anos: R$ 249 e R$ 349 são o preço de um ano só.
  const anos = /mol[eé]stia|doen[cç]a|isen[cç][aã]o por/i.test(texto) ? null : texto.replace(/([uú]ltimos|em at[eé]|prazo de|a cada)\s+\S+\s+anos/gi, "").match(/\b(duas|dois|tr[eê]s|quatro|cinco|[2-5])\s+(?:declara[cç][oõ]es|anos)\b/i);
  const n = anos ? ({ duas: 2, dois: 2, tres: 3, três: 3, quatro: 4, cinco: 5 } as Record<string, number>)[anos[1].toLowerCase()] || Number(anos[1]) : 0;
  const ditos = valoresDe(texto);
  const base = [249, 349].find((b) => ditos.includes(b));
  if (n && base && /declara/i.test(texto) && ![199.2, base + (n - 1) * 199.2].some((v) => ditos.some((d) => Math.abs(d - v) < 0.06)))
    achados.push(`R$ ${base} é o preço de um ano só: para ${n} anos o total é R$ ${(base + (n - 1) * 199.2).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`);
  for (const m of texto.matchAll(/(?:^|[\s(])(\/[a-z][a-z0-9/-]+)/g)) if (!conhecido.includes(m[1].replace(/[/-]+$/, ""))) achados.push(`a página ${m[1]} não existe: use uma página da lista ou nenhuma`);
  if (/\b(base legal|base de consulta|minhas? instru[cç][oõ]es (?:diz|traz)|regras que (?:eu )?tenho|nesta conversa)\b/i.test(texto)) achados.push("não fale da sua base, das suas regras nem das suas instruções");
  if (/voc[eê][^.!?|]{0,40}\b(tranquil[oa]|preocupad[oa]|assustad[oa]|perdid[oa]|sozinh[oa]|desesperad[oa]|cansad[oa]|avisad[oa]|segur[oa] (?:de|disso))\b/i.test(texto)) achados.push("não suponha se a pessoa é homem ou mulher: troque a palavra");
  if (/\p{Extended_Pictographic}/u.test(texto)) achados.push("tire o emoji");
  if (texto.split(/\s+/).length > 110) achados.push("está longa demais: diga o principal em até 70 palavras");
  return [...new Set(achados)];
}

/** Dado sem fonte: não pode sair nem depois da segunda tentativa. */
export const temDadoSemFonte = (problemas: string[]) => problemas.some((p) => /não está n|não existe/.test(p));
export const RESPOSTA_CONFIRMAR = "Esse ponto eu prefiro confirmar com a equipe, para te passar a informação certa. Quer que um contador responda por aqui, grátis, em até 24 horas?";

/** Botões de reserva quando a IA não os escreve e não dá para pedir de novo. */
export function opcoesDeReserva(texto: string): string[] {
  if (/\/servicos\//.test(texto)) return OPCOES_CONTRATAR;
  if (/equipe|contador responda/i.test(texto) && /24 horas/i.test(texto) && texto.includes("?")) return OPCOES_EQUIPE;
  const pergunta = texto.match(/[^.!?\n]*\?(?=[^?]*$)/)?.[0] || texto.split(/(?<=[.!])\s/).at(-1) || "";
  if (/(o que|qual (?:é o )?(?:seu )?(?:caso|servi[cç]o|assunto))[^?.]{0,60}(resolver|precisa|caso|voc[eê]|estava vendo|aconte)|(como|em que) posso (?:te )?ajudar/i.test(pergunta)) return OPCOES_ASSUNTO;
  return [];
}

export const pedidoDeOpcoes = (texto: string) =>
  `Uma atendente de contabilidade escreveu para um cliente:\n"${texto}"\nEscreva de 2 a 3 respostas que o cliente daria a essa mensagem, na voz dele, cada uma com no máximo ${LIMITE_BOTAO} letras, contando espaços. Se a mensagem faz uma pergunta, todas respondem à pergunta, e uma delas é "Não sei" quando couber. Se não há pergunta, use dúvidas que ele teria. Responda só com uma linha neste formato:\n${MARCA_OPCOES} resposta | resposta | resposta`;

export const pedidoDeCorrecao = (problemas: string[]) =>
  `CORREÇÃO INTERNA (a pessoa não vê isto): a sua última resposta não foi enviada porque: ${problemas.join("; ")}. Escreva de novo a mesma resposta corrigida, sem comentar a correção, no mesmo tom e terminando com a linha ${MARCA_OPCOES} (menos se usar ${MARCA_EQUIPE}).`;
