import type { Metadata } from "next";
import { adminClient } from "@/lib/supabase/admin";
import { HomePage, type HeroBannerConfig } from "./home-page";
import { ServicosDaCapa } from "./servicos-da-capa";
import { SERVICOS } from "@/lib/servicos";
import { itensDaLista } from "./precos/itens-da-lista";
import { TEMAS } from "./descubra/roteiro";
import type { CasoDaCapa } from "./resolver";

export const metadata: Metadata = {
  title: { absolute: "Olá, Contador — Contabilidade sob demanda para seu caso" },
  description: "Conte o que está acontecendo, envie os documentos pelo celular, e a nossa equipe de contadores cuida do seu caso do começo ao fim, com relatório assinado com CRC.",
  alternates: { canonical: "https://www.olacontador.com.br/" },
  openGraph: {
    type: "website",
    siteName: "Olá, Contador",
    title: "Olá, Contador — Contabilidade sob demanda para seu caso",
    description: "Conte o que está acontecendo, envie os documentos pelo celular, e a nossa equipe de contadores cuida do seu caso do começo ao fim, com relatório assinado com CRC.",
    url: "https://www.olacontador.com.br/",
    locale: "pt_BR",
  },
  twitter: {
    card: "summary_large_image",
    title: "Olá, Contador — Contabilidade sob demanda para seu caso",
    description: "Conte o que está acontecendo, envie os documentos pelo celular, e nossos contadores cuidam do seu caso do começo ao fim.",
  },
};

const PRINCIPAIS = new Set(["ir-malha", "cpf-cpf", "ir-atraso", "mei-das", "ir-venda", "empresa-inapto"]);
const URGENTES = new Set(["ir-malha", "cpf-cpf", "cpf-decore", "mei-certidao", "empresa-inapto", "empresa-simples"]);

function casosDaCapa(meiCents: number): CasoDaCapa[] {
  return TEMAS.flatMap((t) => t.casos.flatMap((c) => {
    const s = SERVICOS.find((x) => x.slug === c.slug);
    if (!s) return [];
    const chave = `${t.id}-${c.id}`;
    return [{ tema: t.id, id: c.id, titulo: c.titulo, centavos: s.categorySlug === "mei" ? meiCents : s.priceCents, aPartir: s.categorySlug === "pequenas-empresas", prazo: s.prazo.replace("Em até", "até").replace("48h", "48 h"), principal: PRINCIPAIS.has(chave), urgente: URGENTES.has(chave) }];
  }));
}

function formatReais(cents: number): string {
  return `R$ ${Math.round(cents / 100)}`;
}

function jsonLdServico(pfCents: number, pjCents: number) {
  return {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    name: "Olá, Contador",
    url: "https://www.olacontador.com.br/",
    description: "Atendimento contábil sob demanda com contadores especializados, dedicado ao seu caso. Envie o caso e os documentos pelo celular e receba relatório assinado com CRC.",
    areaServed: "BR",
    priceRange: `${formatReais(pfCents)} - ${formatReais(pjCents)}`,
    // Perfis oficiais: ajudam buscadores e IAs a reconhecer que são a mesma empresa.
    sameAs: [
      "https://www.instagram.com/olacontador",
      "https://br.trustpilot.com/review/olacontador.com.br",
    ],
    parentOrganization: {
      "@type": "Organization",
      name: "Hexx Serviços Digitais",
      legalName: "HEXX SERVIÇOS DIGITAIS LTDA",
      taxID: "62.414.421/0001-16",
      url: "https://hexxdigital.com.br/",
      // O perfil no Reclame Aqui está no nome da razão social.
      sameAs: ["https://www.reclameaqui.com.br/empresa/hexx-servicos-digitais-ltda/"],
    },
  };
}

const JSON_LD_FAQ = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    { "@type": "Question", name: "O atendimento é grátis mesmo?", acceptedAnswer: { "@type": "Answer", text: "É. Pelo WhatsApp você conta o caso, tira dúvidas e descobre o que precisa ser feito, o prazo e o valor, sem pagar nada. A Clara, nossa assistente virtual, responde na hora. Se precisar da equipe, a resposta vem em até 24 horas. Você só paga se quiser contratar o serviço ou marcar uma videochamada." } },
    { "@type": "Question", name: "Quem está por trás da Olá, Contador?", acceptedAnswer: { "@type": "Answer", text: "A Hexx Contabilidade Digital. A Olá, Contador é o serviço especializado da Hexx para resolver casos específicos, principalmente de pessoa física e MEI: você contrata só quando precisar, sem mensalidade. A empresa é a HEXX Serviços Digitais (CNPJ 62.414.421/0001-16), e a equipe é a mesma." } },
    { "@type": "Question", name: "Preciso agendar? Em quanto tempo fica pronto?", acceptedAnswer: { "@type": "Answer", text: "Não. O atendimento por chat é na hora, e o serviço você contrata sem marcar nada: para pessoa física e MEI, a conclusão é em até 48 horas úteis. Só a videochamada com o contador tem horário marcado, e ela é opcional: 30 minutos por R$ 150, sem o serviço incluído." } },
    { "@type": "Question", name: "Meu caso é urgente, tem prazo vencendo. E agora?", acceptedAnswer: { "@type": "Answer", text: "O melhor é não esperar o último dia, porque o prazo da Receita não para. Confira a data no documento, conte o caso para a Clara e contrate o serviço indicado, ou marque uma videochamada com o contador se quiser orientação antes." } },
    { "@type": "Question", name: "Tenho mais de um CNPJ. Preciso pagar um atendimento pra cada?", acceptedAnswer: { "@type": "Answer", text: "Sim, cada CNPJ é tratado como um caso separado, porque a situação fiscal de cada empresa é diferente." } },
    { "@type": "Question", name: "Atendem fora do horário comercial?", acceptedAnswer: { "@type": "Answer", text: "A Clara responde no WhatsApp a qualquer hora, de graça. Quando a resposta depende da equipe, ela chega em até 24 horas." } },
  ],
};

async function precoDe(id: string, fallbackCents: number): Promise<number> {
  const admin = adminClient();
  if (!admin) return fallbackCents;
  const { data } = await admin.from("servicos").select("price_cents").eq("id", id).maybeSingle();
  return data?.price_cents ?? fallbackCents;
}

async function heroConfigDe(): Promise<HeroBannerConfig | null> {
  const admin = adminClient();
  if (!admin) return null;
  const { data } = await admin
    .from("configuracoes")
    .select("valor")
    .eq("chave", "hero_banner_config")
    .maybeSingle();
  return (data?.valor as HeroBannerConfig) ?? null;
}

// Página pronta em cache, renovada a cada 5 min (e na hora ao salvar o banner no painel).
export const revalidate = 300;

export default async function Page() {
  const [pf, pj, heroConfig] = await Promise.all([
    precoDe("pf", 24900),
    precoDe("pj-atendimento", 34900),
    heroConfigDe(),
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdServico(pf, pj)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD_FAQ) }} />
      <HomePage
        heroConfig={heroConfig}
        casos={casosDaCapa(pj)}
        apartirCents={pf}
        listas={{ pf: itensDaLista(SERVICOS, "pessoa-fisica"), mei: itensDaLista(SERVICOS, "mei", pj), emp: itensDaLista(SERVICOS, "pequenas-empresas") }}
        mapaServicos={<ServicosDaCapa />}
      />
    </>
  );
}
