"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { MessageCircle, X } from "lucide-react";
import styles from "./whatsapp-hexx.module.css";

export const HEXX_WHATSAPP_NUMERO = "5547984935695";
const NUMERO_VISIVEL = "(47) 98493-5695";

export function linkWhatsApp(mensagem: string) {
  return `https://wa.me/${HEXX_WHATSAPP_NUMERO}?text=${encodeURIComponent(mensagem)}`;
}

// A Olá, Contador não tem número próprio: atende pelo WhatsApp da Hexx. Quem
// chega lá vê outra marca, então o botão avisa isso ANTES de abrir a conversa.
export function WhatsAppHexx({ variante = "flutuante" }: { variante?: "flutuante" | "link" }) {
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
                <span>{NUMERO_VISIVEL}</span>
              </div>
              <a
                className={styles.abrir}
                href={linkWhatsApp("Olá! Vim pelo site da Olá, Contador e quero falar com um contador.")}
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
