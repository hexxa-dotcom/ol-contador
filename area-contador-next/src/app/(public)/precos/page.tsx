import { textoCobertura } from "@/lib/cobertura";
import { SERVICOS } from "@/lib/servicos";
import { adminClient } from "@/lib/supabase/admin";
import { SiteHeader, SiteFooter } from "@/components/site-shell";
import { FaqAccordion } from "../faq-accordion";
import { EscolhaDePerfil } from "./escolha-de-perfil";
import { itensDaLista } from "./itens-da-lista";
import { TopoEscuro, ClaraEGarantias, SecaoTopo, ChamadaFinal, visual } from "../blocos";

export const revalidate = 600; // Cache ISR com revalidação em segundo plano a cada 10 minutos

function formatReais(cents: number): string {
  return `R$ ${Math.round(cents / 100)}`;
}

function faqList(consultaCents: number) {
  return [
    { p: "O valor é mensal?", r: "Não. Você paga uma vez pelo atendimento que contratar e pronto: sem mensalidade e sem fidelidade. Se precisar de novo no futuro, contrata de novo." },
    { p: "Além do serviço, vou pagar mais alguma coisa?", r: "Só o que é do governo, se houver: impostos, multas e juros em atraso, pagos direto por guia em seu nome, e taxas de Junta ou cartório nos casos de empresa. A gente mostra esses valores antes, junto com o nosso, e nada é feito sem você aprovar." },
    { p: "Preciso entender de imposto para ser atendido?", r: 'Não. Você conta o que aconteceu com as suas palavras — "recebi uma carta assustadora", "vendi meu carro", "não declarei ano passado" — e anexa o que tiver. Traduzir a burocracia é o nosso trabalho, não o seu.' },
    { p: "O que é o relatório do atendimento?", r: "É um PDF assinado por contador com registro CRC dizendo o que aconteceu, o que foi feito e o que vem agora — como uma receita médica, só que do seu imposto. Fica guardado na sua área do cliente para baixar quando quiser." },
    { p: "O que o valor cobre?", r: `${textoCobertura()} Nos anos extras de imposto de renda, o desconto é de 20%. Na declaração anual do MEI, cada ano a mais custa R$ 199,20.` },
    { p: "Como funciona o pagamento?", r: `Preço fixo, combinado antes, pago na hora de contratar — no Pix (com 5% de desconto) ou no cartão, em até 3x. Sem mensalidade e sem fidelidade: você paga pelo atendimento que usar. Nos serviços de empresa, o valor parte de ${formatReais(consultaCents)} e é fechado por escrito antes de qualquer execução.` },
    { p: "Não sei qual serviço de empresa é o meu — preciso pagar pra descobrir?", r: "Não. Pergunte pelo WhatsApp: a gente indica o serviço antes de qualquer cobrança. A análise do seu caso é grátis, antes de qualquer pagamento." },
    { p: "Em quanto tempo meu caso é resolvido?", r: "Para pessoa física e MEI, em até 48 horas úteis, contadas do envio dos documentos. Casos de empresas que dependem de órgãos públicos levam até 5 dias úteis ou mais; o prazo aparece na página do serviço. E você não fica no escuro: pela área do cliente acompanha cada etapa, do pré-atendimento ao relatório entregue." },
    { p: "E se vocês não conseguirem resolver o meu caso?", r: "Se a nossa equipe concluir que não consegue resolver, devolvemos o valor total que você pagou. A devolução é espontânea: a gente avisa e devolve, sem você precisar pedir. A garantia completa está nos Termos de Uso." },
    { p: "E se eu ficar com dúvida depois?", r: "Você tem retorno grátis em até 7 dias após o atendimento. E como os próximos passos ficam por escrito no relatório, você não depende da memória — nem da nossa, nem da sua." },
    { p: "Quem está por trás da Olá, Contador?", r: "A Hexx Contabilidade Digital. A Olá, Contador é o serviço especializado da Hexx para resolver casos específicos, principalmente de pessoa física e MEI: você contrata só quando precisar, sem mensalidade. A empresa é a HEXX Serviços Digitais (CNPJ 62.414.421/0001-16), e a equipe é a mesma." },
  ];
}

async function precoDe(id: string, fallbackCents: number): Promise<number> {
  const admin = adminClient();
  if (!admin) return fallbackCents;
  const { data } = await admin.from("servicos").select("price_cents").eq("id", id).maybeSingle();
  return data?.price_cents ?? fallbackCents;
}

async function precos() {
  const [pf, pj, consulta] = await Promise.all([
    precoDe("pf", 24900),
    precoDe("pj-atendimento", 34900),
    precoDe("consulta", 79900),
  ]);
  return { pf, pj, consulta };
}

export async function generateMetadata() {
  const { pf, pj } = await precos();
  return {
    title: "Preços de contador online por atendimento",
    alternates: { canonical: "https://www.olacontador.com.br/precos" },
    description: `Preço fixo por atendimento, sem mensalidade, com relatório assinado com CRC. PF ${formatReais(pf)}, PJ ${formatReais(pj)}.`,
  };
}

export default async function PrecosPage() {
  const { pf, pj, consulta } = await precos();
  const FAQ = faqList(Math.min(...SERVICOS.filter((s) => s.categorySlug === "pequenas-empresas").map((s) => s.priceCents)));
  const JSON_LD_FAQ = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((item) => ({
      "@type": "Question",
      name: item.p,
      acceptedAnswer: { "@type": "Answer", text: item.r },
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD_FAQ) }} />
      <SiteHeader active="precos" />
      <main className={visual.pagina}>
        <TopoEscuro
          selo="Contadores com CRC ativo"
          titulo={<>Resolva com a Receita <em>sem sair de casa</em></>}
          sub="Escolha o seu caso. A análise é grátis e você vê o valor antes de pagar."
        />

        <div className={visual.conteudo}>
          <EscolhaDePerfil
            pf={itensDaLista(SERVICOS, "pessoa-fisica")}
            mei={itensDaLista(SERVICOS, "mei", pj)}
            emp={itensDaLista(SERVICOS, "pequenas-empresas")}
          />
          <div style={{ marginTop: 20 }}>
            <ClaraEGarantias contexto="Está na página de preços e quer a análise grátis do caso." />
          </div>
        </div>

        <div className={visual.conteudoBaixo}>
          <section className={visual.secao}>
            <SecaoTopo titulo="Perguntas de quem chegou até aqui" sub="Tire suas dúvidas antes de contratar" />
            <FaqAccordion faqList={FAQ} />
          </section>
          <ChamadaFinal
            titulo="Quanto custa continuar adiando isso?"
            sub="Multa e juros da Receita não esperam. Com preço fechado antes, você resolve e sai com o caminho por escrito."
            botao="Escolher meu atendimento"
            href="#planos"
          />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
