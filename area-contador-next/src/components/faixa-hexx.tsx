import Image from "next/image";
import { ArrowUpRight, MessageCircle } from "lucide-react";
import { linkWhatsApp } from "@/components/whatsapp-hexx";
import styles from "./faixa-hexx.module.css";

export const HEXX_SITE = "https://hexxdigital.com.br/?utm_source=olacontador&utm_medium=site";
const HEXX_WHATSAPP = linkWhatsApp("Olá! Vim pelo site da Olá, Contador e quero conhecer a Hexx.");

// Faixa que apresenta a contabilidade mensal da Hexx (a empresa por trás da
// Olá, Contador) pra quem tem ou vai abrir CNPJ. Cores e logo são da Hexx.
export function FaixaHexx() {
  return (
    <section className={styles.faixa} aria-labelledby="faixa-hexx-titulo">
      <div className={styles.cartao}>
        <div className={styles.texto}>
          <Image className={styles.logo} src="/marcas/hexx.svg" alt="Hexx" width={110} height={25} />
          <h2 id="faixa-hexx-titulo" className={styles.titulo}>
            Tem empresa ou vai abrir uma? <span>Contabilidade digital para quem presta serviço.</span>
          </h2>
          <p className={styles.descricao}>
            Nota fiscal, guias e cobrança no app, com um contador de verdade no WhatsApp. Preço fixo.
          </p>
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
