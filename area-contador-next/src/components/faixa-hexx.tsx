"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, FileText, MessageCircle, TrendingDown } from "lucide-react";
import { HEXX_SITE } from "@/lib/contato";
import styles from "./faixa-hexx.module.css";

// As frases seguem o que o site da Hexx promete (hexxdigital.com.br):
// mudar aqui só o que também estiver lá.
const CARTOES = [
  { Icone: FileText, destaque: "Nota e guias no app", texto: "Emita a nota fiscal, pague a guia pelo Pix e veja o mês inteiro num lugar só." },
  { Icone: TrendingDown, destaque: "Imposto a partir de 6%", texto: "Com o Fator R: pró-labore e faturamento acompanhados todo mês, no menor valor que a lei permite." },
  { Icone: MessageCircle, destaque: "Contador no WhatsApp", texto: "Gente de verdade para tirar dúvidas, com preço fixo e sem você precisar entrar no e-CAC." },
];

// Banner da contabilidade mensal da Hexx (a empresa por trás da Olá,
// Contador) para quem tem ou vai abrir CNPJ. No celular os cartões deslizam
// para o lado com o dedo; no computador ficam os três lado a lado.
export function FaixaHexx() {
  const trilho = useRef<HTMLDivElement>(null);
  const [atual, setAtual] = useState(0);

  useEffect(() => {
    const el = trilho.current;
    if (!el) return;
    const aoRolar = () => {
      const largura = el.firstElementChild ? (el.firstElementChild as HTMLElement).offsetWidth + 12 : el.clientWidth;
      setAtual(Math.min(CARTOES.length - 1, Math.round(el.scrollLeft / largura)));
    };
    el.addEventListener("scroll", aoRolar, { passive: true });
    return () => el.removeEventListener("scroll", aoRolar);
  }, []);

  const irPara = (i: number) => {
    const el = trilho.current;
    const alvo = el?.children[i] as HTMLElement | undefined;
    if (el && alvo) el.scrollTo({ left: alvo.offsetLeft - el.offsetLeft, behavior: "smooth" });
  };

  return (
    <section className={styles.faixa} aria-label="Conheça a Hexx, a contabilidade mensal">
      <div className={styles.cartao}>
        <div className={styles.topo}>
          <Image className={styles.logo} src="/marcas/hexx.svg" alt="Hexx" width={96} height={22} />
          <span className={styles.selo}>da mesma equipe do Olá, Contador</span>
        </div>
        <h2 className={styles.titulo}>
          Tem empresa ou vai abrir uma? <span>A Hexx cuida da sua contabilidade todo mês.</span>
        </h2>

        <div className={styles.trilho} ref={trilho}>
          {CARTOES.map(({ Icone, destaque, texto }) => (
            <article key={destaque} className={styles.item}>
              <span className={styles.icone}><Icone size={20} aria-hidden="true" /></span>
              <b>{destaque}</b>
              <p>{texto}</p>
            </article>
          ))}
        </div>
        <div className={styles.pontos}>
          {CARTOES.map((c, i) => (
            <button key={c.destaque} type="button" className={styles.ponto} data-ativo={i === atual}
              aria-label={`Mostrar ${i + 1} de ${CARTOES.length}`} aria-current={i === atual} onClick={() => irPara(i)} />
          ))}
        </div>

        <div className={styles.rodape}>
          <a className={styles.principal} href={HEXX_SITE} target="_blank" rel="noopener noreferrer">
            <span>Conhecer a Hexx</span>
            <ArrowUpRight size={18} aria-hidden="true" />
          </a>
          <span className={styles.nota}>Preço fixo por mês, sem surpresa</span>
        </div>
      </div>
    </section>
  );
}
