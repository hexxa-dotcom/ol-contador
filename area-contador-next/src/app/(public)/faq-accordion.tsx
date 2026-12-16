"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import styles from "./faq.module.css";

// Perguntas frequentes no estilo de 16/12/2026: um bloco branco, uma linha por pergunta.
export function FaqAccordion({ faqList }: { faqList: { p: string; r: string }[] }) {
  const [aberta, setAberta] = useState<number | null>(null);
  return (
    <div className={styles.bloco}>
      {faqList.map((item, i) => {
        const open = aberta === i;
        return (
          <div key={i} className={`${styles.item} ${open ? styles.aberta : ""}`}>
            <button type="button" className={styles.pergunta} aria-expanded={open} onClick={() => setAberta(open ? null : i)}>
              <span>{item.p}</span>
              <i aria-hidden="true"><Plus size={16} strokeWidth={2.5} /></i>
            </button>
            <div className={styles.resposta} hidden={!open}>
              <p>{item.r}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
