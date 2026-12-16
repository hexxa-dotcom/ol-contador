"use client";

import type { ReactNode } from "react";
import { MessageCircle } from "lucide-react";
import { linkWhatsApp } from "@/lib/contato";
import styles from "./chat-site.module.css";

// O atendimento é pelo WhatsApp da Hexx (a Clara responde e a equipe assume no Chatwoot).
// Os botões "Falar com a Clara" e a bolha do site abrem a conversa direto por lá.
const MENSAGEM = "Olá! Vim pelo site do Olá, Contador e gostaria de conversar sobre o meu caso.";
export const LINK_WHATSAPP = linkWhatsApp(MENSAGEM);

type Pedido = { contexto?: string; equipe?: boolean; nome?: string; telefone?: string };

// Qualquer botão do site abre a mesma conversa no WhatsApp (os campos de contexto ficam por compatibilidade).
export function AbrirChat({ children, className }: { children: ReactNode; className?: string } & Pedido) {
  return (
    <a href={LINK_WHATSAPP} target="_blank" rel="noopener noreferrer" className={`${styles.base} ${className ?? styles.linkTexto}`}>
      {children}
    </a>
  );
}

// A bolha de WhatsApp que acompanha a página.
export function ChatSite() {
  return (
    <a href={LINK_WHATSAPP} target="_blank" rel="noopener noreferrer" className={styles.bolha} aria-label="Falar com a gente no WhatsApp">
      <MessageCircle size={26} aria-hidden="true" />
    </a>
  );
}
