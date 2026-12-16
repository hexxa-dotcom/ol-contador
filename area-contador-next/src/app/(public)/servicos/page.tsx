import type { Metadata } from "next";
import { getAllServicos } from "@/lib/servicos";
import { SiteHeader, SiteFooter } from "@/components/site-shell";
import { ServicosClient } from "./servicos-client";
import { TopoEscuro, ClaraEGarantias, visual as v } from "../blocos";

export const metadata: Metadata = {
  title: "Serviços de contador online com preço fixo",
  description: "Malha fina, CPF pendente, MEI atrasado, baixa de CNPJ, parcelamentos e certidões. Veja o preço de cada serviço de contador, sem mensalidade.",
  alternates: {
    canonical: "https://www.olacontador.com.br/servicos",
  },
  openGraph: {
    title: "Serviços Contábeis Sob Demanda — Pessoa Física, MEI e Empresas",
    description: "Sem mensalidade fixa. Resolva sua pendência fiscal pontual com parecer técnico assinado por contadores habilitados no CRC.",
    url: "https://www.olacontador.com.br/servicos",
    siteName: "Olá, Contador",
    locale: "pt_BR",
    type: "website",
  },
  keywords: [
    "decore contador",
    "regularizar cpf suspenso",
    "sair da malha fina irpf",
    "regularizar mei atrasado",
    "dar baixa cnpj mei com divida",
    "parcelamento divida ativa pgfn",
    "reativar cnpj inapto",
    "certidao negativa cnd federal",
    "ganho de capital gcap imovel",
    "carne leao autonomos",
    "contador online avulso"
  ]
};

export default function ServicosIndexPage() {
  const servicos = getAllServicos();

  // JSON-LD estruturado de Catálogo de Ofertas para o Google
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "OfferCatalog",
    name: "Catálogo de Serviços Contábeis Sob Demanda — Olá, Contador",
    description: "Serviços de regularização fiscal, cadastral e declarações para pessoas físicas, MEIs e microempresas.",
    url: "https://www.olacontador.com.br/servicos",
    numberOfItems: servicos.length,
    itemListElement: servicos.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "Service",
        name: item.title,
        description: item.excerpt,
        url: `https://www.olacontador.com.br/servicos/${item.slug}`,
        provider: {
          "@type": "Organization",
          name: "Olá, Contador",
          url: "https://www.olacontador.com.br",
        },
        offers: {
          "@type": "Offer",
          price: (item.priceCents / 100).toFixed(2),
          priceCurrency: "BRL",
        },
      },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SiteHeader active="servicos" />

      <main className={v.pagina}>
        <TopoEscuro
          selo="Preço fixo, sem mensalidade"
          titulo={<>Todos os serviços, <em>com preço fechado</em></>}
          sub="Pessoa física, MEI e empresas. Toque no seu para ver o que está incluso, os documentos e o prazo."
        />
        <div className={v.conteudo}>
          <ServicosClient servicos={servicos} />
          <div style={{ marginTop: 20 }}>
            <ClaraEGarantias contexto="Está na lista de serviços e não sabe qual é o seu." />
          </div>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
