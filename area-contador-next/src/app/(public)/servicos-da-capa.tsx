import Link from "next/link";
import { ArrowRight, Building2, ChevronDown, Store, User } from "lucide-react";
import { AbrirChat } from "@/components/chat-site";
import { getAllServicos, type ServicoItem } from "@/lib/servicos";
import styles from "./servicos-da-capa.module.css";

const GRUPOS: { id: ServicoItem["categorySlug"]; titulo: string; Icone: typeof User }[] = [
  { id: "pessoa-fisica", titulo: "Pessoa física", Icone: User },
  { id: "mei", titulo: "MEI", Icone: Store },
  { id: "pequenas-empresas", titulo: "Empresa", Icone: Building2 },
];

// Ligações da capa para a página de cada serviço (ajuda quem já sabe o que
// procura e o Google a encontrar todas). No celular cada grupo abre ao toque;
// os links continuam no HTML mesmo fechados.
// Fica no servidor para não levar o catálogo inteiro ao navegador.
export function ServicosDaCapa() {
  const servicos = getAllServicos();

  return (
    <section id="servicos" className={styles.secao}>
      <div className={styles.caixa}>
        <h2 className={styles.titulo}>Já sabe o serviço que procura?</h2>
        <p className={styles.sub}>Abra a página dele e veja preço, prazo e documentos.</p>
        <div className={styles.grupos}>
          {GRUPOS.map(({ id, titulo, Icone }) => (
            <div key={id} className={`${styles.grupo} ${styles[id] ?? ""}`}>
              <input type="checkbox" id={`servicos-${id}`} className={styles.chave} />
              <h3 className={styles.cabeca}>
                <label htmlFor={`servicos-${id}`}>
                  <span className={styles.icone}><Icone size={20} aria-hidden="true" /></span>
                  {titulo}
                  <ChevronDown size={20} className={styles.seta} aria-hidden="true" />
                </label>
              </h3>
              <ul className={styles.lista}>
                {servicos
                  .filter((s) => s.categorySlug === id)
                  .map((s) => (
                    <li key={s.slug}>
                      <Link href={`/servicos/${s.slug}`} prefetch={false}>{s.shortTitle}</Link>
                    </li>
                  ))}
              </ul>
              {id === "mei" && (
                <p className={styles.duvida}>Não achou o seu caso? <AbrirChat contexto="Lista de serviços da capa.">Pergunte no WhatsApp, é grátis</AbrirChat></p>
              )}
            </div>
          ))}
        </div>
        <p className={styles.todos}>
          <Link href="/servicos">Ver todos os serviços com preços <ArrowRight size={16} aria-hidden="true" /></Link>
        </p>
      </div>
    </section>
  );
}
