import type { ReactNode } from "react";
import Link from "next/link";
import { CheckCircle2, MessageCircle } from "lucide-react";
import { AbrirChat } from "@/components/chat-site";
import { SiteHeader, SiteFooter } from "@/components/site-shell";
import { FaqAccordion } from "./faq-accordion";
import { CasoAndando } from "./caso-andando";
import { Resolver, type CasoDaCapa } from "./resolver";
import { AmostraRelatorio, DeixarParaDepois } from "./vendas";
import { FormasDeAtendimento } from "./formas";
import vd from "./vendas.module.css";
import { EscolhaDePerfil } from "./precos/escolha-de-perfil";
import type { ItemDaLista } from "./precos/itens-da-lista";
import { SecaoTopo, GarantiasBloco, ClaraBloco, ChamadaFinal, visual as v } from "./blocos";
import styles from "./home-novo.module.css";

// Capa no estilo visual de 16/12/2026 (o mesmo da página de preços).

const CASOS = [
  { titulo: "Caiu na malha fina e não sabia o motivo", fizemos: "Achamos o erro na declaração e enviamos a retificadora.", depois: "Situação regularizada, sem multa extra." },
  { titulo: "CPF suspenso ou com restrição", fizemos: "Levantamos as pendências e pedimos a liberação na Receita.", depois: "CPF liberado para banco, crédito e trabalho." },
  { titulo: "CNPJ inapto", fizemos: "Entregamos as declarações em atraso e reativamos o cadastro.", depois: "Empresa ativa e emitindo nota de novo." },
  { titulo: "Venda de imóvel", fizemos: "Calculamos as isenções do ganho de capital e o DARF certo.", depois: "Declaração enviada, com comprovante oficial." },
];

const FAQ = [
  { p: "O atendimento é grátis mesmo?", r: "É. Pelo WhatsApp você conta o caso, tira dúvidas e descobre o que precisa ser feito, o prazo e o valor, sem pagar nada. A Clara, nossa assistente virtual, responde na hora. Se precisar da equipe, a resposta vem em até 24 horas. Você só paga se quiser contratar o serviço ou marcar uma videochamada." },
  { p: "O valor é mensal?", r: "Não. Você paga uma vez pelo atendimento que contratar e pronto: sem mensalidade e sem fidelidade. Se precisar de novo no futuro, contrata de novo." },
  { p: "Além do serviço, vou pagar mais alguma coisa?", r: "Só o que é do governo, se houver: impostos, multas e juros em atraso, pagos direto por guia em seu nome, e taxas de Junta ou cartório nos casos de empresa. A gente mostra esses valores antes, junto com o nosso, e nada é feito sem você aprovar." },
  { p: "Quem está por trás da Olá, Contador?", r: "A Hexx Contabilidade Digital. A Olá, Contador é o serviço especializado da Hexx para resolver casos específicos, principalmente de pessoa física e MEI: você contrata só quando precisar, sem mensalidade. A empresa é a HEXX Serviços Digitais (CNPJ 62.414.421/0001-16), e a equipe é a mesma." },
  { p: "Preciso agendar? Em quanto tempo fica pronto?", r: "Não. O atendimento por chat é na hora, e o serviço você contrata sem marcar nada: para pessoa física e MEI, a conclusão é em até 48 horas úteis. Só a videochamada com o contador tem horário marcado, e ela é opcional: 30 minutos por R$ 150, sem o serviço incluído." },
  { p: "Minha situação é urgente, tem prazo vencendo. E agora?", r: "O melhor é não esperar o último dia, porque o prazo da Receita não para. Confira a data no documento, conte o caso para a Clara e contrate o serviço indicado, ou marque uma videochamada com o contador se quiser orientação antes." },
  { p: "Tenho mais de um CNPJ. Preciso pagar um atendimento pra cada?", r: "Sim, cada CNPJ é tratado separadamente, porque a situação cadastral e fiscal de cada empresa é única." },
  { p: "Vocês atendem fora do horário comercial?", r: "A Clara responde no WhatsApp a qualquer hora, de graça. Quando a resposta depende da equipe, ela chega em até 24 horas." },
];

export interface HeroBannerConfig {
  texture?: "amassado" | "dobras" | "liso";
  color?: "verde" | "creme" | "laranja";
  layout?: "com-imagem" | "sem-imagem";
  title?: string;
  subtitle?: string;
  ctaText?: string;
}

const TITULO_PADRAO = "Resolva seus problemas com a Receita *sem sair de casa*";
const SUB_PADRAO = "Conte o que aconteceu pelo WhatsApp, de graça: resposta na hora ou em até 24 horas. Se quiser que o contador resolva, você vê o valor antes.";

// Trechos entre *asteriscos* ganham a cor de destaque (o título vem do painel).
function titulo(texto: string): ReactNode {
  if (!texto.includes("*")) return texto;
  return texto.split(/\*([^*]+)\*/g).map((parte, i) => (i % 2 ? <em key={i}>{parte}</em> : parte));
}

export function HomePage({
  heroConfig,
  casos,
  apartirCents,
  listas,
  mapaServicos,
}: {
  heroConfig?: HeroBannerConfig | null;
  casos: CasoDaCapa[];
  apartirCents: number;
  listas: { pf: ItemDaLista[]; mei: ItemDaLista[]; emp: ItemDaLista[] };
  mapaServicos?: ReactNode;
}) {
  // O título antigo do painel dava lugar ao novo; textos novos salvos no painel continuam valendo.
  const tituloPainel = heroConfig?.title && !heroConfig.title.startsWith("A forma mais simples") ? heroConfig.title : null;
  const subPainel = heroConfig?.subtitle && !heroConfig.subtitle.startsWith("Sem jargões") ? heroConfig.subtitle : null;

  const ctaPainel = heroConfig?.ctaText && heroConfig.ctaText !== "Resolver meu caso agora" ? heroConfig.ctaText : null;

  return (
    <>
      <SiteHeader active="home" heroColor="verde" transparentOnTop={false} />
      <main className={v.pagina}>
        <header className={`${v.hero} ${vd.topo}`}>
          <div className={vd.topoGrade}>
            <div className={vd.topoTexto}>
              <span className={v.heroSelo}>Atendimento grátis pelo WhatsApp</span>
              <h1>{titulo(tituloPainel || TITULO_PADRAO)}</h1>
              <p>{subPainel || SUB_PADRAO}</p>
              <div className={v.heroAcoes}>
                <AbrirChat className={v.heroBotao}><MessageCircle size={19} aria-hidden="true" /> {ctaPainel || "Contar meu caso grátis"}</AbrirChat>
                <Link className={v.heroBotaoSec} href="#resolver">Ver serviços e preços</Link>
              </div>
              <div className={v.heroSelos}>
                <span><CheckCircle2 size={15} /> Sem mensalidade</span>
                <span><CheckCircle2 size={15} /> Preço antes de pagar</span>
                <span><CheckCircle2 size={15} /> Contadores com CRC</span>
              </div>
            </div>
            <CasoAndando />
          </div>
        </header>

        <div className={v.conteudo}>
          <Resolver casos={casos} />

          <section className={v.secao}>
            <SecaoTopo rotulo="Vale resolver logo?" titulo="E se eu deixar para depois?" sub="Quase tudo com a Receita fica mais caro com o tempo. Resolvendo antes, costuma ser simples." />
            <DeixarParaDepois />
          </section>

          <section id="como-funciona" className={v.secao}>
            <SecaoTopo rotulo="Como funciona" titulo="Três passos, sem sair de casa" />
            <ol className={vd.trilha}>
              <li><i>1</i><b>Conte o seu caso</b><span>grátis, pelo WhatsApp</span></li>
              <li><i>2</i><b>Contrate, se quiser</b><span>com o valor fechado antes, e mande os documentos</span></li>
              <li><i>3</i><b>Receba resolvido</b><span>com relatório assinado pelo contador</span></li>
            </ol>
            <AmostraRelatorio />
          </section>

          <section id="formas" className={v.secao}>
            <SecaoTopo rotulo="Atendimento" titulo="Comece de graça e decida depois" sub="O chat é grátis e resolve a maior parte das dúvidas. O resto é opcional." />
            <FormasDeAtendimento apartirCents={apartirCents} />
          </section>

          <section id="precos" className={v.secao}>
            <SecaoTopo rotulo="Preços" titulo="Sem mensalidade, sem surpresa" sub="Escolha o seu perfil. A análise é grátis e você vê o valor antes de pagar." />
            <EscolhaDePerfil pf={listas.pf} mei={listas.mei} emp={listas.emp} />
          </section>

          <section id="casos" className={v.secao}>
            <SecaoTopo rotulo="Casos resolvidos" titulo="Problemas parecidos com o seu" sub="Sem nomes, com sigilo: o que estava travado e como o contador resolveu." />
            <div className={styles.casos}>
              {CASOS.map((c) => (
                <article key={c.titulo} className={styles.caso}>
                  <h3>{c.titulo}</h3>
                  <p><b>O que fizemos</b>{c.fizemos}</p>
                  <p className={styles.depois}><CheckCircle2 size={16} /> {c.depois}</p>
                </article>
              ))}
            </div>
          </section>

          <section className={v.secao}>
            <div className={`${v.duplo} ${vd.igual}`}>
              <ClaraBloco contexto="Está na capa do site e quer a análise grátis do caso." />
              <GarantiasBloco comRelatorio />
            </div>
          </section>
        </div>

        {mapaServicos}

        <div className={v.conteudoBaixo}>
          <section id="duvidas" className={v.secao}>
            <SecaoTopo titulo="Dúvidas comuns" />
            <FaqAccordion faqList={FAQ} />
          </section>
          <ChamadaFinal titulo="Pronto para tirar essa pendência da cabeça?" sub="Conta o seu caso e resolva ainda hoje, com preço fechado antes." />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
