"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { ArrowUpRight, MessageCircle } from "lucide-react";
import { HEXX_SITE, linkWhatsApp } from "@/lib/contato";
import styles from "./faixa-hexx.module.css";

const HEXX_WHATSAPP = linkWhatsApp("Olá! Vim pelo site da Olá, Contador e quero conhecer a Hexx.");

// As frases seguem o que o site da Hexx promete (hexxdigital.com.br):
// mudar aqui só o que também estiver lá.
const SLIDES = [
  {
    chamada: "Tem empresa ou vai abrir uma?",
    destaque: "Contabilidade digital para quem presta serviço.",
    texto: "Nota fiscal, guias e cobrança no app, com um contador de verdade no WhatsApp. Preço fixo.",
  },
  {
    chamada: "Presta serviço pelo Simples?",
    destaque: "Imposto a partir de 6% com o Fator R.",
    texto: "Pró-labore e faturamento acompanhados todo mês para você pagar o menor imposto que a lei permite.",
  },
  {
    chamada: "Imposto sem e-CAC.",
    destaque: "A guia chega pronta. Copia o Pix e pronto.",
    texto: "Todo mês, no menor valor que a lei permite, direto no app da Hexx.",
  },
];

const INTERVALO_MS = 6000;

// Faixa que apresenta a contabilidade mensal da Hexx (a empresa por trás da
// Olá, Contador) pra quem tem ou vai abrir CNPJ. Troca de mensagem sozinha,
// para quando o visitante passa o mouse ou foca, e fica parada para quem
// pede menos movimento no aparelho. Cores e logo são da Hexx.
export function FaixaHexx() {
  const [atual, setAtual] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [semMovimento, setSemMovimento] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const aplicar = () => setSemMovimento(mq.matches);
    aplicar();
    mq.addEventListener("change", aplicar);
    return () => mq.removeEventListener("change", aplicar);
  }, []);

  useEffect(() => {
    if (pausado || semMovimento) return;
    const id = window.setInterval(() => setAtual((i) => (i + 1) % SLIDES.length), INTERVALO_MS);
    return () => window.clearInterval(id);
  }, [pausado, semMovimento]);

  return (
    <section
      className={styles.faixa}
      aria-roledescription="carrossel"
      aria-label="Conheça a Hexx"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
    >
      <div className={styles.cartao}>
        <div className={styles.texto}>
          <Image className={styles.logo} src="/marcas/hexx.svg" alt="Hexx" width={110} height={25} />
          <div className={styles.slides} aria-live={pausado ? "polite" : "off"}>
            {SLIDES.map((s, i) => (
              <div
                key={s.chamada}
                className={styles.slide}
                data-ativo={i === atual}
                aria-hidden={i !== atual}
                role="group"
                aria-roledescription="mensagem"
                aria-label={`${i + 1} de ${SLIDES.length}`}
              >
                <h2 className={styles.titulo}>
                  {s.chamada} <span>{s.destaque}</span>
                </h2>
                <p className={styles.descricao}>{s.texto}</p>
              </div>
            ))}
          </div>
          <div className={styles.pontos}>
            {SLIDES.map((s, i) => (
              <button
                key={s.chamada}
                type="button"
                className={styles.ponto}
                data-ativo={i === atual}
                aria-label={`Mostrar mensagem ${i + 1} de ${SLIDES.length}`}
                aria-current={i === atual}
                onClick={() => setAtual(i)}
              />
            ))}
          </div>
        </div>
        <div className={styles.acoes}>
          <a className={styles.principal} href={HEXX_SITE} target="_blank" rel="noopener noreferrer">
            <span>Conhecer a Hexx</span>
            <ArrowUpRight size={18} aria-hidden="true" />
          </a>
          <a className={styles.secundario} href={HEXX_WHATSAPP} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={18} aria-hidden="true" />
            <span>Falar no WhatsApp</span>
          </a>
        </div>
      </div>
    </section>
  );
}
