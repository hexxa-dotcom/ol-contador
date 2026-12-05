// Nomes amigáveis dos planos. O banco ainda guarda os antigos; depois que forem
// renomeados lá, esta tradução deixa de fazer efeito e pode sair.
const AMIGAVEL: Record<string, string> = { "Pessoa Física": "Para Você", "Empresas 1": "MEI e Simples", "Empresas 2": "Empresas sob medida" };

export function nomeDoPlano(nome: string): string {
  return AMIGAVEL[nome] || nome;
}
