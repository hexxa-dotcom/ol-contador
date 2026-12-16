import { MessageCircleQuestion } from "lucide-react";
import { AbrirChat } from "@/components/chat-site";
import styles from "./duvida-chamada.module.css";

// "Ainda estou com dúvida": leva a pessoa para a conversa no WhatsApp.
export function DuvidaChamada({ contexto, nomeInicial, telefoneInicial }: { contexto: string; nomeInicial?: string; telefoneInicial?: string }) {
  return (
    <AbrirChat className={styles.botao} contexto={contexto} nome={nomeInicial} telefone={telefoneInicial}>
      <MessageCircleQuestion size={18} aria-hidden="true" /> Ainda estou com dúvida
    </AbrirChat>
  );
}
