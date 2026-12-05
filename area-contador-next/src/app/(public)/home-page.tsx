"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { SiteHeader, SiteFooter } from "@/components/site-shell";
import { AbrirChat } from "@/components/chat-site";
import { Reveal, Carrossel } from "./carrossel";
import { CasesShowcase } from "./cases-showcase";
import { TimelineSteps } from "./timeline-steps";
import { CountUp } from "./count-up";
import { ProtocolCard } from "./protocol-card";

import { FaqAccordion } from "./faq-accordion";
import { GlowCard } from "@/components/ui/glow-card";
import {
  ShieldCheck,
  ArrowRight,
  Zap,
  TrendingUp,
  Clock,
  CheckCircle2,
  Smartphone,
  FileText,
  Lock,
} from "lucide-react";
import styles from "./home.module.css";
import { Topicos } from "./topicos";

const PASSOS = [
  { n: "01", t: "Escolha o formato ideal", d: "Escolha o Atendimento Express para resolver hoje mesmo por mensagens, ou Agende um horário para conversar com calma por vídeo/chat." },
  { n: "02", t: "Envie seus dados direto pelo celular", d: "Tire foto dos documentos e conte o que houve direto no navegador — sem baixar nenhum aplicativo e sem formulários chatos." },
  { n: "03", t: "Receba a solução e o parecer oficial", d: "Acompanhe cada etapa com o contador responsável até a regularização (pessoa física e MEI em até 48 horas úteis)." },
];

const CASOS = [
  { titulo: "Caiu na malha fina e não sabia o motivo", fizemos: "Identificamos o erro na declaração e transmitimos a retificadora.", depois: "Situação 100% regularizada, sem multas extras." },
  { titulo: "CPF cancelado ou com restrição", fizemos: "Levantamos as omissões fiscais e protocolamos a liberação na Receita.", depois: "CPF liberado para contas bancárias, crédito e trabalho." },
  { titulo: "CNPJ travado ou inapto", fizemos: "Entregamos as declarações em atraso e reativamos o cadastro.", depois: "CNPJ ativo e liberado para emitir notas normalmente." },
  { titulo: "Venda de imóvel ou ganho de capital", fizemos: "Calculamos as isenções legais (GCAP) e geramos o DARF correto.", depois: "Declaração transmitida sem erros e com comprovante oficial." },
];

const FAQ = [
  { p: "Quem está por trás da Olá, Contador?", r: "A Hexx Contabilidade Digital. A Olá, Contador é o serviço especializado da Hexx para resolver casos específicos, principalmente de pessoa física e MEI: você contrata só quando precisar, sem mensalidade. A empresa é a HEXX Serviços Digitais (CNPJ 62.414.421/0001-16), e a equipe é a mesma." },
  { p: "Preciso agendar? Em quanto tempo fica pronto?", r: "Não precisa agendar. Você contrata e envia o caso na hora. Para pessoa física e MEI, a conclusão é em até 48 horas úteis. Se preferir, também dá para agendar uma conversa." },
  { p: "Minha situação é urgente, tem prazo vencendo. E agora?", r: "Avise isso logo no início do atendimento. Casos com prazo apertado são priorizados imediatamente pelo contador responsável." },
  { p: "Tenho mais de um CNPJ. Preciso pagar um atendimento pra cada?", r: "Sim, cada CNPJ é tratado separadamente, porque a situação cadastral e fiscal de cada empresa é única." },
  { p: "Vocês atendem fora do horário comercial?", r: "Você pode enviar sua mensagem a qualquer hora — a análise do contador acontece dentro do prazo de resposta combinado." },
];

const money = (cents: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(cents / 100);

/** Selo estrelado (recorte em CSS, sem SVG) pra destacar uma ação */
function SeloEstrela({ children }: { children: ReactNode }) {
  return <div className={styles.seloEstrela}><span>{children}</span></div>;
}

export interface HeroBannerConfig {
  texture?: "amassado" | "dobras" | "liso";
  color?: "verde" | "creme" | "laranja";
  layout?: "com-imagem" | "sem-imagem";
  title?: string;
  subtitle?: string;
  ctaText?: string;
}

const DEFAULT_HERO_CONFIG: Required<HeroBannerConfig> = {
  texture: "amassado",
  color: "verde",
  layout: "com-imagem",
  title: "A forma mais simples de resolver seus problemas com a Receita",
  subtitle: "Sem jargões, sem agendamentos demorados. Conectamos você diretamente a um contador especialista para destravar seu CPF, CNPJ ou IRPF em tempo recorde.",
  ctaText: "Resolver meu caso agora",
};

function formatHeadline(text: string) {
  if (text.includes("*")) {
    const parts = text.split(/\*([^*]+)\*/g);
    return parts.map((part, i) =>
      i % 2 === 1 ? (
        <span key={i} className={styles.heroGradientCoral}>
          {part}
        </span>
      ) : (
        part
      )
    );
  }
  if (text === DEFAULT_HERO_CONFIG.title) {
    return (
      <>
        A forma mais simples de resolver seus<br />
        <span className={styles.heroGradientCoral}>problemas com a Receita</span>
      </>
    );
  }
  return text;
}

export function HomePage({
  precos,
  heroConfig: serverHeroConfig,
  mapaServicos,
}: {
  precos: { pf: number; pj: number; consulta: number };
  heroConfig?: HeroBannerConfig | null;
  mapaServicos?: ReactNode;
}) {
  const currentConfig = { ...DEFAULT_HERO_CONFIG, ...(serverHeroConfig || {}) };
  const texture = currentConfig.texture;
  const color = currentConfig.color;
  const layout = currentConfig.layout;
  const title = currentConfig.title;
  const subtitle = currentConfig.subtitle;
  const ctaText = currentConfig.ctaText;

  const colorClass =
    color === "creme"
      ? styles.heroCream
      : color === "laranja"
      ? styles.heroOrange
      : styles.heroGreen;

  const textureClass =
    texture === "amassado"
      ? styles.textureAmassado
      : texture === "dobras"
      ? styles.textureDobras
      : "";

  const layoutClass = layout === "sem-imagem" ? styles.heroCentered : "";

  return (
    <>
      <SiteHeader active="home" heroColor={color} />

      {/* =========================================================================
          HERO BANNER INTEIRIÇO COM TEXTURAS & CORES CONFIGURÁVEIS
      ========================================================================= */}
      <section className={`${styles.hero} ${colorClass} ${layoutClass}`}>
        {/* Imagem de Fundo Inteiriça do Banner (apenas se layout !== "sem-imagem") */}
        {layout !== "sem-imagem" && (
          <div className={styles.heroBackdrop}>
            <Image
              src="/illustrations/atendimento-hero-pf.png"
              alt="Atendimento Contábil Sob Demanda — Olá, Contador"
              fill
              priority
              quality={95}
              className={styles.heroBackdropImage}
            />
            {/* Degradê de fusão para garantir contraste do texto à esquerda */}
            <div className={styles.heroBackdropOverlay} />
          </div>
        )}

        {/* Camada de Textura de Papel */}
        {texture !== "liso" && textureClass && (
          <div className={`${styles.heroPaperTexture} ${textureClass}`} />
        )}

        <div className={styles.heroContainer}>
          <div className={styles.heroContent}>
            <Reveal>
              <div className={styles.eyebrowSocial}>
                <CheckCircle2 size={15} style={{ color: "#34D399" }} />
                <span>Atendimento online com contador de verdade</span>
              </div>
            </Reveal>

            <h1 className={styles.heroTitleBold}>
              {formatHeadline(title)}
            </h1>

            <p className={styles.heroSub}>
              {subtitle}
            </p>

            <div className={styles.heroActions}>
              <Link className={styles.btnCoralGlow} href="#resolver">
                <span>{ctaText}</span>
                <ArrowRight size={18} />
              </Link>
              <Link className={styles.btnGhostGlass} href="#como-funciona">
                Como funciona
              </Link>
            </div>

            {/* Micro Badges de Confiança */}
            <div className={styles.heroTrustBadges}>
              <span><CheckCircle2 size={15} style={{ color: "#34D399" }} /> Sem baixar nada</span>
              <span><CheckCircle2 size={15} style={{ color: "#34D399" }} /> Prazo informado antes de pagar</span>
              <span><CheckCircle2 size={15} style={{ color: "#34D399" }} /> Contadores especialistas</span>
            </div>

          </div>
        </div>
      </section>

      <Topicos />

      {/* COMO FUNCIONA */}
      <section id="como-funciona" className={styles.section}>
        <div className={styles.container}>
          <Reveal>
            <div className={styles.sectionHead}>
              <span className={styles.sectionLabel}>Como funciona</span>
              <h2 className={styles.sectionTitle}>Três passos, do jeito mais simples possível</h2>
            </div>
          </Reveal>
          <Reveal>
            <TimelineSteps steps={PASSOS} />
          </Reveal>
        </div>
      </section>

      {/* PREÇOS */}
      <section id="precos" className={styles.section}>
        <div className={styles.container}>
          <Reveal>
            <div className={styles.sectionHead}>
              <span className={styles.sectionLabel}>Preços transparentes</span>
              <h2 className={styles.sectionTitle}>Sem mensalidade, sem surpresas</h2>
            </div>
          </Reveal>
          <Reveal>
            <Carrossel className={styles.pricingGrid}>
              <div className={`${styles.priceCard} ${styles.featured}`}>
                <span className={styles.featuredBadge}>Regularização de CPF</span>
                <h3>Para Você</h3>
                <div className={styles.modalities}>Atendimento Express</div>
                <div className={styles.priceValue}>R$ {money(precos.pf)}</div>
                <div className={styles.priceNote}>por atendimento Express — para regularizar CPF pendente, IRPF, malha fina e débitos individuais</div>
                <Link className={styles.btnPrimary} href="/agendar?plano=pf">Quero Regularizar meu CPF</Link>
              </div>
              <div className={styles.priceCard}>
                <span className={styles.featuredBadge} style={{ background: "#093726", color: "#60E0B4" }}>MEI & Simples Nacional</span>
                <h3>MEI e Simples</h3>
                <div className={styles.modalities}>Atendimento Express</div>
                <div className={styles.priceValue}>R$ {money(precos.pj)}</div>
                <div className={styles.priceNote}>por atendimento Express — para parcelamentos de dívidas, guias DAS atrasadas e regularização de CNPJ</div>
                <Link className={styles.btnPrimary} href="/agendar?plano=pj">Quero Regularizar meu CNPJ</Link>
              </div>
              <div className={styles.priceCard}>
                <span className={styles.featuredBadge} style={{ background: "#1F2937", color: "#F3F4F6" }}>Sob medida</span>
                <h3>Empresas sob medida</h3>
                <div className={styles.modalities}>Para demandas estruturais e empresas de qualquer porte</div>
                <div className={styles.priceValue}>R$ {money(precos.consulta)}</div>
                <div className={styles.priceNote}>valor de referência, fechado por escrito — não sabe qual serviço é o seu? pergunte no chat</div>
                <Link className={styles.btnPrimary} href="/precos#planos">Ver planos para empresas</Link>
              </div>
            </Carrossel>
          </Reveal>
        </div>
      </section>

      {/* Banner bold — GARANTIA TOTAL DE DEVOLUÇÃO */}
      <section className={styles.section} style={{ paddingTop: 0 }}>
        <div className={styles.container}>
          <Reveal>
            <div className={styles.bannerBold}>
              <h2 className={styles.bannerTitle}>Garantia total de<br />devolução</h2>
              <p className={styles.bannerSub}>Se o contador analisar seus dados e identificar que não há como ajudar na sua situação, você recebe 100% do valor de volta na hora. Sem burocracia, sem letras miúdas.</p>
              <div className={styles.pricingFooter}>
                <div className={styles.pfItem}>
                  <Clock size={18} style={{ color: "#FF9C7E", flexShrink: 0 }} />
                  <span><b>Conclusão em até 48h úteis</b> para PF e MEI</span>
                </div>
                <div className={styles.pfItem}>
                  <CheckCircle2 size={18} style={{ color: "#34D399", flexShrink: 0 }} />
                  <span>Equipe de <b>contadores especialistas</b></span>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* CASOS ANTES/DEPOIS — Histórias reais */}
      <section id="casos" className={styles.section}>
        <div className={styles.container}>
          <div className={styles.casesCard}>
            <Reveal>
              <div className={styles.sectionHead}>
                <span className={styles.sectionLabel} style={{ color: 'var(--pub-mint-glow)' }}>Histórias reais</span>
                <h2 className={styles.sectionTitle} style={{ color: '#fff' }}>Problemas parecidos com o seu, resolvidos</h2>
                <p className={styles.sectionDesc} style={{ color: 'rgba(255,255,255,0.7)' }}>Sem nomes, com total sigilo — apenas o que estava travado e como o contador resolveu.</p>
              </div>
            </Reveal>
            
            <Reveal>
              <CasesShowcase casos={CASOS} />
            </Reveal>
          </div>
        </div>
      </section>

      {/* CONFIANÇA */}
      <section id="confianca" className={styles.section}>
        <div className={styles.container}>
          <Reveal>
            <div className={styles.sectionHead}>
              <span className={styles.sectionLabel}>Segurança & Agilidade</span>
              <h2 className={styles.sectionTitle}>O que garante a sua tranquilidade</h2>
              <p className={styles.sectionDesc}>Sem pegadinhas, sem burocracia. Entenda como cuidamos da sua situação do início ao fim.</p>
            </div>
          </Reveal>
          <Reveal>
            <div className={styles.trustBlock}>
              <GlowCard className={styles.trustCard}>
                <div className={styles.trustCardHead}>
                  <div className={styles.check} style={{ background: "rgba(226, 91, 56, 0.12)", color: "#E25B38" }}>
                    <Zap size={18} />
                  </div>
                  <h3>Comece hoje, sem marcar horário</h3>
                </div>
                <p className={styles.body}>Envie o caso logo depois de contratar. O contador analisa a documentação e conclui dentro do prazo do serviço.</p>
              </GlowCard>

              <GlowCard className={styles.trustCard}>
                <div className={styles.trustCardHead}>
                  <div className={styles.check} style={{ background: "rgba(37, 99, 235, 0.12)", color: "#2563EB" }}>
                    <Smartphone size={18} />
                  </div>
                  <h3>100% no navegador, sem baixar nada</h3>
                </div>
                <p className={styles.body}>Zero aplicativos ocupando espaço. Acesse sua área protegida por um link simples no celular ou PC com 1 toque.</p>
              </GlowCard>

              <GlowCard className={styles.trustCard}>
                <div className={styles.trustCardHead}>
                  <div className={styles.check} style={{ background: "rgba(16, 185, 129, 0.12)", color: "#10B981" }}>
                    <Lock size={18} />
                  </div>
                  <h3>Contadores Especialistas &amp; Senhas temporárias</h3>
                </div>
                <p className={styles.body}>Profissionais dedicados e habilitados para o seu caso. Seus acessos fiscais nunca ficam salvos.</p>
              </GlowCard>

              <GlowCard className={styles.trustCard}>
                <div className={styles.trustCardHead}>
                  <div className={styles.check} style={{ background: "rgba(245, 158, 11, 0.12)", color: "#D97706" }}>
                    <FileText size={18} />
                  </div>
                  <h3>Parecer Técnico Documentado</h3>
                </div>
                <p className={styles.body}>Tudo o que é feito vira um relatório formal assinado, com validade jurídica e registro CRC.</p>
              </GlowCard>
            </div>
          </Reveal>
        </div>
      </section>

      {/* PROVA & RELATÓRIO FINAL */}
      <section className={styles.section}>
        <div className={styles.container}>
          <div className={styles.proofStats}>
            <Reveal>
              <div className={styles.stat}>
                <motion.div
                  initial={{ width: 0 }}
                  whileInView={{ width: "100%" }}
                  viewport={{ once: true, margin: "0px 0px -50px 0px" }}
                  transition={{ duration: 2, ease: "easeOut" }}
                  style={{ height: "3px", background: "var(--pub-coral)", position: "absolute", top: 0, left: 0, borderRadius: "2px" }}
                />
                <div className={styles.statNum}>+<CountUp to={1000} format={(n) => new Intl.NumberFormat("pt-BR").format(n)} /></div>
                <div className={styles.statLabel}>atendimentos realizados</div>
              </div>
            </Reveal>
            <Reveal>
              <div className={styles.stat}>
                <motion.div
                  initial={{ width: 0 }}
                  whileInView={{ width: "100%" }}
                  viewport={{ once: true, margin: "0px 0px -50px 0px" }}
                  transition={{ duration: 2, ease: "easeOut", delay: 0.1 }}
                  style={{ height: "3px", background: "var(--pub-coral)", position: "absolute", top: 0, left: 0, borderRadius: "2px" }}
                />
                <div className={styles.statNum}><CountUp to={24} />h</div>
                <div className={styles.statLabel}>tempo de resposta</div>
              </div>
            </Reveal>
            <Reveal>
              <div className={styles.stat}>
                <motion.div
                  initial={{ width: 0 }}
                  whileInView={{ width: "100%" }}
                  viewport={{ once: true, margin: "0px 0px -50px 0px" }}
                  transition={{ duration: 2, ease: "easeOut", delay: 0.2 }}
                  style={{ height: "3px", background: "var(--pub-coral)", position: "absolute", top: 0, left: 0, borderRadius: "2px" }}
                />
                <div className={styles.statNum}><CountUp to={100} />%</div>
                <div className={styles.statLabel}>segurança e sigilo profissional</div>
              </div>
            </Reveal>
          </div>
          <Reveal>
            <div className={styles.reportPreview}>
              <div className={styles.reportDoc}>
                <div className={styles.rTitle}>Parecer Técnico</div>
                <div className={styles.rLine} style={{ width: "80%" }} />
                <div className={styles.rLine} style={{ width: "90%" }} />
                <div className={styles.rLine} style={{ width: "60%" }} />
                <div className={styles.rLine} style={{ width: "85%" }} />
                <div className={styles.rSeal}>DOC<br />OK</div>
              </div>
              <div className={styles.reportText}>
                <h3>Tudo o que fazemos é comprovado e documentado</h3>
                <p>Ao final do atendimento, você recebe um parecer formal assinado pelo contador responsável — sua garantia oficial de que tudo está em dia.</p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {mapaServicos}

      {/* DÚVIDAS COMUNS */}
      <section id="duvidas" className={styles.section}>
        <div className={styles.container}>
          <Reveal>
            <div className={styles.faqHead}>
              <h2 className={styles.sectionTitle}>Dúvidas comuns</h2>
              <p className={styles.faqSub}>Não achou sua pergunta aqui? <AbrirChat>Pergunte no chat</AbrirChat>.</p>
            </div>
          </Reveal>
          <Reveal>
            <FaqAccordion faqList={FAQ} />
          </Reveal>
        </div>
      </section>

      {/* CTA FINAL */}
      <section className={styles.section} style={{ paddingTop: 0 }}>
        <div className={styles.container}>
          <Reveal>
            <div className={styles.finalCta}>
              <h2>Pronto para tirar essa pendência da cabeça?</h2>
              <p>Fale agora com nossos contadores e resolva sua situação ainda hoje.</p>
              <Link className={styles.btnCoralGlow} href="/descubra">
                <span>Resolver meu caso agora</span>
                <ArrowRight size={18} />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
