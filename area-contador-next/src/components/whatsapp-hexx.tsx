"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { MessageCircle, X } from "lucide-react";
import { HEXX_WHATSAPP_VISIVEL, linkWhatsApp } from "@/lib/contato";
import styles from "./whatsapp-hexx.module.css";

const MENSAGEM_PADRAO = "Olá! Vim pelo site da Olá, Contador e quero falar com um contador.";

type Props = {
  /** "texto" é um link no meio da página, com a aparência que a página der. */
  variante?: "flutuante" | "link" | "texto";
  mensagem?: string;
  className?: string;
  children?: ReactNode;
};

// A Olá, Contador não tem número próprio: atende pelo WhatsApp da Hexx. Quem
// chega lá vê outra marca, então todo contato avisa isso ANTES de abrir a conversa.
export function WhatsAppHexx({ variante = "flutuante", mensagem = MENSAGEM_PADRAO, className, children }: Props) {
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAberto(false);
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [aberto]);

  function irParaConversa() {
    window.gtag?.("event", "whatsapp_clique", { event_category: "atendimento", event_label: window.location.pathname });
    setAberto(false);
  }

  return (
    <>
      {variante === "texto" ? (
        <a
          href={linkWhatsApp(mensagem)}
          className={className}
          aria-haspopup="dialog"
          onClick={(e) => {
            e.preventDefault();
            setAberto(true);
          }}
        >
          {children}
        </a>
      ) : (
        <button
          type="button"
          className={variante === "flutuante" ? styles.flutuante : styles.link}
          aria-haspopup="dialog"
          aria-label="Falar no WhatsApp"
          onClick={() => setAberto(true)}
        >
          <MessageCircle size={variante === "flutuante" ? 24 : 18} aria-hidden="true" />
          <span>{variante === "flutuante" ? "WhatsApp" : "Precisa de ajuda? Falar no WhatsApp"}</span>
        </button>
      )}

      {aberto &&
        createPortal(
          <div className={styles.fundo} onClick={() => setAberto(false)}>
            <div className={styles.folha} role="dialog" aria-modal="true" aria-labelledby="whatsapp-hexx-titulo" onClick={(e) => e.stopPropagation()}>
              <button type="button" className={styles.fechar} aria-label="Fechar" onClick={() => setAberto(false)}>
                <X size={20} />
              </button>
              <h2 id="whatsapp-hexx-titulo">Nosso WhatsApp é o da Hexx</h2>
              <p>
                A Olá, Contador é um serviço da <b>Hexx Contabilidade Digital</b>. Na conversa você vai ver a marca Hexx:
                é a nossa equipe mesmo.
              </p>
              <div className={styles.marca}>
                <Image src="/marcas/hexx.svg" alt="Hexx" width={110} height={25} />
                <span>{HEXX_WHATSAPP_VISIVEL}</span>
              </div>
              <a
                className={styles.abrir}
                href={linkWhatsApp(mensagem)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={irParaConversa}
              >
                <MessageCircle size={19} aria-hidden="true" />
                <span>Abrir o WhatsApp</span>
              </a>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
