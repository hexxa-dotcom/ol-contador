import { Suspense } from "react";
import { pedidoDoServico } from "@/lib/pedidoDoServico";
import { CheckoutClient } from "./checkout-client";

export const metadata = { title: "Finalizar contratação", robots: "noindex" };

// /checkout?servico=<endereço do serviço> abre direto no pagamento (é o link que
// a equipe manda na conversa). Sem ele, vale o pedido guardado pelo guia ou pela agenda.
export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ servico?: string | string[] }> }) {
  const { servico } = await searchParams;
  return (
    <Suspense fallback={null}>
      <CheckoutClient pedidoDoLink={pedidoDoServico(typeof servico === "string" ? servico : null)} />
    </Suspense>
  );
}
