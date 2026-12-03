"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, X } from "lucide-react";
import styles from "./instalar-app.module.css";

// Evento do Chrome/Edge/Android que permite abrir o instalador nativo. É
// capturado por um script no layout raiz, porque costuma disparar antes de o
// React hidratar a página.
type PromptInstalacao = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

declare global {
  interface Window {
    __ocInstalar?: PromptInstalacao | null;
  }
}

type Aparelho = "ios" | "ios-outro-app" | "android" | "computador";

function detectarAparelho(): Aparelho {
  const ua = navigator.userAgent;
  // iPadOS se apresenta como Mac; o toque é o que entrega.
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (ios) return /Instagram|FBAN|FBAV|Line\/|WhatsApp/.test(ua) ? "ios-outro-app" : "ios";
  return /Android/.test(ua) ? "android" : "computador";
}

const PASSOS: Record<Aparelho, string[]> = {
  ios: [
    "Toque no botão Compartilhar (o quadrado com a seta para cima). Em alguns iPhones ele fica dentro do menu “…”.",
    "Role a lista e escolha “Adicionar à Tela de Início”.",
    "Toque em “Adicionar”. O ícone da Olá, Contador aparece junto dos seus apps.",
  ],
  "ios-outro-app": [
    "Você está dentro do navegador de outro aplicativo. Toque no menu (“…”) e escolha “Abrir no Safari”.",
    "No Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”.",
    "Toque em “Adicionar” para concluir.",
  ],
  android: [
    "Toque no menu do navegador (os três pontinhos).",
    "Escolha “Instalar app” ou “Adicionar à tela inicial”.",
    "Confirme. O ícone da Olá, Contador aparece junto dos seus apps.",
  ],
  computador: [
    "No Chrome ou Edge, clique no ícone de instalar no fim da barra de endereço.",
    "Se ele não aparecer, abra o menu do navegador e procure por “Instalar Olá, Contador”.",
    "No celular, abra olacontador.com.br e toque neste mesmo botão.",
  ],
};

export function InstalarApp({ className, rotulo = "Instalar o app" }: { className?: string; rotulo?: string }) {
  const [disponivel, setDisponivel] = useState(false);
  const [ajuda, setAjuda] = useState<Aparelho | null>(null);

  useEffect(() => {
    // Já aberto como app instalado: não há o que oferecer.
    const instalado =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setDisponivel(!instalado);
    const aoInstalar = () => {
      setDisponivel(false);
      setAjuda(null);
    };
    window.addEventListener("appinstalled", aoInstalar);
    return () => window.removeEventListener("appinstalled", aoInstalar);
  }, []);

  useEffect(() => {
    if (!ajuda) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAjuda(null);
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [ajuda]);

  async function instalar() {
    const prompt = window.__ocInstalar;
    if (!prompt) {
      setAjuda(detectarAparelho());
      return;
    }
    window.__ocInstalar = null; // cada evento só pode ser usado uma vez
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === "accepted") setDisponivel(false);
  }

  if (!disponivel) return null;

  return (
    <>
      <button type="button" className={`${styles.botao} ${className ?? ""}`} onClick={() => void instalar()}>
        <Download size={17} aria-hidden="true" />
        <span>{rotulo}</span>
      </button>

      {ajuda &&
        createPortal(
          <div className={styles.fundo} onClick={() => setAjuda(null)}>
            <div className={styles.folha} role="dialog" aria-modal="true" aria-label="Como instalar o app" onClick={(e) => e.stopPropagation()}>
              <button type="button" className={styles.fechar} aria-label="Fechar" onClick={() => setAjuda(null)}>
                <X size={20} />
              </button>
              <h2>Instalar no seu aparelho</h2>
              <p>Sem loja de aplicativos e sem ocupar espaço. Você abre direto na sua área.</p>
              <ol>
                {PASSOS[ajuda].map((passo) => (
                  <li key={passo}>{passo}</li>
                ))}
              </ol>
              <button type="button" className={styles.ok} onClick={() => setAjuda(null)}>
                Entendi
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
