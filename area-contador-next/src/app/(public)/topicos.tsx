import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AbrirChat } from "@/components/chat-site";
import { TEMAS } from "./descubra/roteiro";
import { ICONES } from "./descubra/icones";
import styles from "./topicos.module.css";

// Porta de entrada do quiz na capa: a pessoa escolhe o assunto, sem precisar
// saber o nome do serviço.
export function Topicos() {
  return (
    <section id="resolver" className={styles.secao}>
      <div className={styles.caixa}>
        <h2 className={styles.titulo}>O que você precisa resolver?</h2>
        <p className={styles.sub}>Escolha um assunto. São três perguntas rápidas e você vê preço, prazo e documentos.</p>
        <div className={styles.grade}>
          {TEMAS.map((t) => {
            const Icone = ICONES[t.id];
            return (
              <Link key={t.id} href={`/descubra?tema=${t.id}`} className={`${styles.cartao} ${styles[t.id] ?? ""}`}>
                <span className={styles.icone}><Icone size={26} aria-hidden="true" /></span>
                <b>{t.titulo}</b>
                <small>{t.resumo}</small>
                <span className={styles.comecar}>Começar <ArrowRight size={16} aria-hidden="true" /></span>
              </Link>
            );
          })}
        </div>
        <p className={styles.outro}>
          Não sabe qual é o seu caso?{" "}
          <AbrirChat contexto="Não sabe em qual tópico o caso se encaixa.">Pergunte no WhatsApp</AbrirChat>
        </p>
      </div>
    </section>
  );
}
