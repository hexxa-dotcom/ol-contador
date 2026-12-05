// Contas de preço usadas pelo checkout (tela) e pela API: precisam bater.
export const DESCONTO_PIX = 0.05;
export const MAX_PARCELAS = 3;
// Menor cobrança que a conta do Asaas aceita.
export const MINIMO_COBRANCA_CENTS = 1500;

export function valorFinalCents(baseCents: number, codigoCents: number, pix: boolean): number {
  const aposCodigo = Math.max(0, baseCents - codigoCents);
  return pix ? Math.round(aposCodigo * (1 - DESCONTO_PIX)) : aposCodigo;
}

// Código menor que o preço vira desconto; o que sobra precisa atingir o mínimo
// mesmo com o abatimento do Pix.
export function sobraPagavel(baseCents: number, codigoCents: number): boolean {
  return valorFinalCents(baseCents, codigoCents, true) >= MINIMO_COBRANCA_CENTS;
}
