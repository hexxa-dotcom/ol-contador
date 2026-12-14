"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import styles from "./chat-site.module.css";

// A janela de conversa é a mesma dos dois sites e vem do site da Hexx. A conversa
// fica no atendimento (Chatwoot), onde a Clara responde e a equipe assume.
const JANELA = "https://hexxdigital.com.br/chat-atendimento.js";
const EVENTO = "oc-abrir-chat";

type Pedido = { contexto?: string; equipe?: boolean; nome?: string; telefone?: string };
type Janela = Window & { ChatAtendimento?: { mostrar(): void; esconder(): void; abrir(p?: Pedido): void } };

// Troca de página remonta o componente: só esconde se nenhuma página o quiser.
let montados = 0;

// Qualquer botão do site abre o mesmo chat, já sabendo de onde a pessoa veio.
export function AbrirChat({ children, className, contexto, equipe, nome, telefone }: { children: ReactNode; className?: string } & Pedido) {
  return (
    <button
      type="button"
      className={`${styles.base} ${className ?? styles.linkTexto}`}
      aria-haspopup="dialog"
      onClick={() => window.dispatchEvent(new CustomEvent<Pedido>(EVENTO, { detail: { contexto, equipe, nome, telefone } }))}
    >
      {children}
    </button>
  );
}

export function ChatSite() {
  const caminho = usePathname() || "";

  useEffect(() => {
    const w = window as Janela;
    montados += 1;
    let pendente: Pedido | undefined;
    // Quem clica antes de a janela carregar não fica sem resposta.
    const esperar = (e: Event) => {
      if (!w.ChatAtendimento) pendente = (e as CustomEvent<Pedido>).detail || {};
    };
    window.addEventListener(EVENTO, esperar);
    const pronta = () => {
      if (montados === 0) return w.ChatAtendimento?.esconder();
      w.ChatAtendimento?.mostrar();
      if (pendente) w.ChatAtendimento?.abrir(pendente);
      pendente = undefined;
    };
    let s = document.getElementById("chat-atendimento") as HTMLScriptElement | null;
    if (w.ChatAtendimento) pronta();
    else {
      if (!s) {
        s = document.createElement("script");
        s.id = "chat-atendimento";
        s.src = JANELA;
        s.async = true;
        s.dataset.marca = "ola";
        document.body.appendChild(s);
      }
      s.addEventListener("load", pronta);
    }
    return () => {
      montados -= 1;
      window.removeEventListener(EVENTO, esperar);
      s?.removeEventListener("load", pronta);
      setTimeout(() => montados === 0 && w.ChatAtendimento?.esconder(), 0);
    };
  }, []);

  // Cada página decide o tamanho do botão.
  useEffect(() => {
    (window as Janela).ChatAtendimento?.mostrar();
  }, [caminho]);

  return null;
}
