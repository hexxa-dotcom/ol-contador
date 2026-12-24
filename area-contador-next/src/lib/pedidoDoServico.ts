import { getServicoBySlug } from "@/lib/servicos";
import { assuntoDoServico } from "@/lib/cobertura";

/** O que a tela de pagamento precisa saber do pedido (é o mesmo formato guardado na sessão pelo guia e pela agenda). */
export type PedidoDoCheckout = {
  slug?: string;
  servicoId: string;
  servicoNome: string;
  precoCents: number;
  assuntoId: string | null;
  assuntoTitulo: string;
  modalidade: "sem_agendamento" | "agendado";
  dia: string | null;
  hora: string | null;
};

/** O plano do banco em que o serviço é cobrado: os de empresa ("sob-demanda") usam o plano "consulta" (ver lib/preco.ts). */
export const planoDoServico = (serviceParam: string) => (serviceParam === "sob-demanda" ? "consulta" : serviceParam);

/**
 * O pedido pronto a partir do serviço: é o que faz /checkout?servico=... abrir
 * direto no pagamento, sem passar pelo guia. O preço da tela sai do catálogo e
 * o cobrado é recalculado no servidor, então mexer no link não muda o valor.
 */
export function pedidoDoServico(slug: string | null | undefined): PedidoDoCheckout | null {
  const servico = slug ? getServicoBySlug(slug) : undefined;
  if (!servico) return null;
  return {
    slug: servico.slug,
    servicoId: planoDoServico(servico.serviceParam),
    servicoNome: servico.category,
    precoCents: servico.priceCents,
    assuntoId: assuntoDoServico(servico.slug),
    assuntoTitulo: servico.shortTitle,
    modalidade: "sem_agendamento",
    dia: null,
    hora: null,
  };
}
