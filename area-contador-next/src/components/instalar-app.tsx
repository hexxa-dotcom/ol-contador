"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Bell, Check, Download, EllipsisVertical, MessageCircle, Share, SquarePlus, X, Zap } from "lucide-react";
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

function jaInstalado(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

type Passo = { texto: ReactNode };

const icone = (el: ReactNode) => <span className={styles.icone}>{el}</span>;

const PASSOS: Record<Aparelho, { titulo: string; passos: Passo[] }> = {
  ios: {
    titulo: "No iPhone, pelo Safari",
    passos: [
      { texto: <>Toque no botão <b>Compartilhar</b> {icone(<Share size={16} />)} (o quadrado com uma seta para cima), na barra de baixo do Safari.</> },
      { texto: <>Role a lista e toque em <b>Adicionar à Tela de Início</b> {icone(<SquarePlus size={16} />)}.</> },
      { texto: <>Toque em <b>Adicionar</b>, no canto de cima. O ícone aparece junto dos seus apps.</> },
    ],
  },
  "ios-outro-app": {
    titulo: "Antes, abra no Safari",
    passos: [
      { texto: <>Você está dentro de outro aplicativo. Toque no menu <b>“…”</b> ou no ícone de bússola e escolha <b>Abrir no Safari</b>.</> },
      { texto: <>No Safari, toque em <b>Compartilhar</b> {icone(<Share size={16} />)}.</> },
      { texto: <>Escolha <b>Adicionar à Tela de Início</b> {icone(<SquarePlus size={16} />)} e toque em <b>Adicionar</b>.</> },
    ],
  },
  android: {
    titulo: "No Android, pelo Chrome",
    passos: [
      { texto: <>Toque no menu do Chrome {icone(<EllipsisVertical size={16} />)} (três pontinhos, no canto de cima).</> },
      { texto: <>Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</> },
      { texto: <>Confirme em <b>Instalar</b>. O ícone aparece junto dos seus apps.</> },
    ],
  },
  computador: {
    titulo: "No computador",
    passos: [
      { texto: <>No Chrome ou Edge, clique no ícone de instalar no fim da barra de endereço.</> },
      { texto: <>Se ele não aparecer, abra o menu do navegador e procure por <b>Instalar Olá, Contador</b>.</> },
      { texto: <>O app instalado é pensado para o celular: abra olacontador.com.br nele e repita aqui.</> },
    ],
  },
};

const MOTIVOS = [
  { icone: <MessageCircle size={18} />, texto: "Acompanhe seu atendimento e converse com o contador com um toque" },
  { icone: <Bell size={18} />, texto: "Veja os avisos do atendimento sem precisar procurar o link no e-mail" },
  { icone: <Zap size={18} />, texto: "Abre rápido, em tela cheia, sem loja de aplicativos e sem ocupar espaço" },
];

/** Verdadeiro quando o site já está aberto como app instalado. */
export function useAppInstalado(): boolean | null {
  const [instalado, setInstalado] = useState<boolean | null>(null);
  useEffect(() => {
    setInstalado(jaInstalado());
    const aoInstalar = () => setInstalado(true);
    window.addEventListener("appinstalled", aoInstalar);
    return () => window.removeEventListener("appinstalled", aoInstalar);
  }, []);
  return instalado;
}

/** Folha com o porquê e o passo a passo, certa para o aparelho de quem abriu. */
export function GuiaInstalacao({ onFechar, onInstalado }: { onFechar: () => void; onInstalado?: () => void }) {
  const [aparelho, setAparelho] = useState<Aparelho | null>(null);
  const [nativo, setNativo] = useState(false);

  useEffect(() => {
    setAparelho(detectarAparelho());
    setNativo(Boolean(window.__ocInstalar));
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") onFechar();
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [onFechar]);

  async function instalarNativo() {
    const prompt = window.__ocInstalar;
    if (!prompt) return;
    window.__ocInstalar = null; // cada evento só pode ser usado uma vez
    setNativo(false);
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === "accepted") {
      onInstalado?.();
      onFechar();
    }
  }

  if (!aparelho) return null;
  const guia = PASSOS[aparelho];

  return createPortal(
    <div className={styles.fundo} onClick={onFechar}>
      <div className={styles.folha} role="dialog" aria-modal="true" aria-label="Como instalar o app" onClick={(e) => e.stopPropagation()}>
        <button type="button" className={styles.fechar} aria-label="Fechar" onClick={onFechar}>
          <X size={20} />
        </button>
        <h2>Instale o app da Olá, Contador</h2>
        <ul className={styles.motivos}>
          {MOTIVOS.map((m) => (
            <li key={m.texto}>
              <span className={styles.motivoIcone}>{m.icone}</span>
              <span>{m.texto}</span>
            </li>
          ))}
        </ul>

        {nativo ? (
          <>
            <button type="button" className={styles.ok} onClick={() => void instalarNativo()}>
              <Download size={18} aria-hidden="true" /> Instalar agora
            </button>
            <p className={styles.nota}>O seu aparelho vai pedir uma confirmação. É só tocar em “Instalar”.</p>
          </>
        ) : (
          <>
            <h3>{guia.titulo}</h3>
            <ol className={styles.passos}>
              {guia.passos.map((passo, i) => (
                <li key={i}>
                  <span className={styles.numero}>{i + 1}</span>
                  <span>{passo.texto}</span>
                </li>
              ))}
            </ol>
            {onInstalado && (
              <button
                type="button"
                className={styles.ok}
                onClick={() => {
                  onInstalado();
                  onFechar();
                }}
              >
                <Check size={18} aria-hidden="true" /> Já instalei
              </button>
            )}
            <button type="button" className={styles.secundario} onClick={onFechar}>
              {onInstalado ? "Fazer isso depois" : "Entendi"}
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

export function InstalarApp({ className, rotulo = "Instalar o app" }: { className?: string; rotulo?: string }) {
  const instalado = useAppInstalado();
  const [aberto, setAberto] = useState(false);
  const fechar = useCallback(() => setAberto(false), []);

  if (instalado !== false) return null;

  return (
    <>
      <button type="button" className={`${styles.botao} ${className ?? ""}`} onClick={() => setAberto(true)}>
        <Download size={17} aria-hidden="true" />
        <span>{rotulo}</span>
      </button>
      {aberto && <GuiaInstalacao onFechar={fechar} />}
    </>
  );
}
