import { getServicoBySlug } from "@/lib/servicos";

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

// Conversa ao vivo com o contador: 30 minutos, vendida à parte, sem o serviço e sem virar desconto.
export const CONVERSA_CENTS = 15000;

type PlanoDePreco = { id: string; price_cents: number; price_agendado_cents: number | null };

// Desde 16/12/2026 cada serviço tem o seu preço (DECORE e ganho de capital
// R$ 299, os demais de pessoa física R$ 249). O plano do banco dá o preço
// geral; se o pedido veio de um serviço do mesmo plano, vale o preço dele,
// mantendo a diferença do atendimento com horário. O valor sempre sai do
// catálogo do servidor, nunca do que o navegador manda.
export function precoDoPlanoParaServico(plano: PlanoDePreco, slug: string | null | undefined): { price_cents: number; price_agendado_cents: number | null } {
  const servico = slug ? getServicoBySlug(slug) : undefined;
  // Os serviços de empresa ("sob-demanda") são cobrados pelo plano "consulta".
  const planoDoServico = servico?.serviceParam === "sob-demanda" ? "consulta" : servico?.serviceParam;
  if (!servico || planoDoServico !== plano.id) return { price_cents: plano.price_cents, price_agendado_cents: plano.price_agendado_cents };
  const diferenca = plano.price_agendado_cents != null ? plano.price_agendado_cents - plano.price_cents : null;
  return { price_cents: servico.priceCents, price_agendado_cents: diferenca != null ? servico.priceCents + diferenca : null };
}
