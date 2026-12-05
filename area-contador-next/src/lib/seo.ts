// Textos que aparecem no resultado de busca. O Google corta por volta de 160
// caracteres: aqui fica com frases inteiras, ou corta numa palavra.
export function descricaoBusca(texto: string, max = 158): string {
  const limpo = texto.replace(/\s+/g, " ").trim();
  if (limpo.length <= max) return limpo;
  const trecho = limpo.slice(0, max);
  const fimDeFrase = trecho.lastIndexOf(". ");
  if (fimDeFrase >= 80) return trecho.slice(0, fimDeFrase + 1);
  return `${trecho.slice(0, trecho.lastIndexOf(" ")).replace(/[,;:(]+$/, "")}…`;
}
