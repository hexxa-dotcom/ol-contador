import type { Metadata } from "next";
import { Suspense } from "react";
import { adminClient } from "@/lib/supabase/admin";
import { getServicoBySlug } from "@/lib/servicos";
import { ITENS_PADRAO } from "@/lib/assuntos";
import { nomeDoPlano } from "@/lib/planos";
import { precoDoPlanoParaServico } from "@/lib/preco";
import { SiteHeader, SiteFooter } from "@/components/site-shell";
import { Guia, GuiaInicial, type Resposta } from "./guia";
import { TEMAS } from "./roteiro";

export const revalidate = 600;

export const metadata: Metadata = {
  title: "Descubra o que você precisa: preço e prazo",
  description: "Responda três perguntas e veja quais documentos separar, o prazo e o preço para resolver seu caso com um contador.",
  alternates: { canonical: "https://www.olacontador.com.br/descubra" },
};

async function planosAtivos() {
  const admin = adminClient();
  if (!admin) return [];
  const { data } = await admin.from("servicos").select("id,name,price_cents,price_agendado_cents").eq("active", true);
  return data || [];
}

const PRECO_PADRAO: Record<string, number> = { pf: 24900, "pj-atendimento": 34900 };

export default async function DescubraPage() {
  const planos = await planosAtivos();

  const respostas: Record<string, Resposta> = {};
  for (const caso of TEMAS.flatMap((t) => t.casos)) {
    const s = getServicoBySlug(caso.slug);
    if (!s) continue;
    const sobMedida = s.serviceParam === "sob-demanda";
    const servicoId = sobMedida ? "consulta" : s.serviceParam;
    const planoBanco = planos.find((p) => p.id === servicoId);
    const plano = planoBanco ? { ...planoBanco, ...precoDoPlanoParaServico(planoBanco, caso.slug) } : undefined;
    const precoCents = sobMedida ? s.priceCents : (plano?.price_cents ?? PRECO_PADRAO[servicoId] ?? s.priceCents);
    const assunto = ITENS_PADRAO[servicoId]?.find((i) => i.id === caso.assunto);
    respostas[caso.slug] = {
      titulo: s.shortTitle,
      explicacao: s.excerpt,
      documentos: s.documentosNecessarios,
      prazo: s.prazo,
      duvidas: s.faqs.slice(0, 3),
      plano: s.serviceParam,
      precoCents,
      precoAgendadoCents: plano?.price_agendado_cents ?? null,
      sobMedida,
      // Com o plano à mão, o botão leva direto ao pagamento.
      pedido: plano ? { servicoId, servicoNome: nomeDoPlano(plano.name), precoCents: plano.price_cents, assuntoId: assunto?.id ?? null } : null,
    };
  }

  return (
    <>
      <SiteHeader />
      <main>
        <Suspense fallback={<GuiaInicial respostas={respostas} />}>
          <Guia respostas={respostas} />
        </Suspense>
      </main>
      <SiteFooter enxuto />
    </>
  );
}
