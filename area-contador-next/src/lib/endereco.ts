// Endereço do tomador, exigido na nota fiscal. Pedido depois do pagamento.
export type Endereco = { cep: string; endereco: string; numero: string; bairro: string; cidade: string; estado: string };

export function enderecoCompleto(e: Partial<Record<keyof Endereco, string | null>> | null | undefined): boolean {
  if (!e) return false;
  const t = (v?: string | null) => (v || "").trim();
  return t(e.cep).replace(/\D/g, "").length === 8 && !!t(e.endereco) && !!t(e.numero) && !!t(e.bairro) && !!t(e.cidade) && t(e.estado).length === 2;
}
