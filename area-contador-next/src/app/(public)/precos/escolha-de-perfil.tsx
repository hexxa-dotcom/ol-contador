"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, User, Store, Building2 } from "lucide-react";
import type { ItemDaLista } from "./itens-da-lista";
import styles from "./escolha.module.css";

// Desenho de 16/12/2026: no celular, três botões no topo escolhem o perfil e
// aparece um card por vez; no computador, os três ficam lado a lado.

type PerfilId = "pf" | "mei" | "emp";

function reais(centavos: number): string {
  const v = centavos / 100;
  return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(".", ",");
}
function moeda(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", { minimumFractionDigits: centavos % 100 ? 2 : 0, maximumFractionDigits: 2 });
}
const parcela = (c: number) => `3x de R$ ${moeda(Math.round(c / 3))}`;
const pix = (c: number) => `R$ ${moeda(Math.round(c * 0.95))}`;

type Perfil = {
  id: PerfilId;
  aba: string;
  rotulo: string;
  titulo: string;
  situacoes: string[];
  apartir: string;
  centavos: number;
  segundaLinha: "pix" | "fechado";
  botao: string;
  href: string;
  verLista: string;
  itens: ItemDaLista[];
  obs?: string;
  Icone: typeof User;
};

export function EscolhaDePerfil({ pf, mei, emp }: { pf: ItemDaLista[]; mei: ItemDaLista[]; emp: ItemDaLista[] }) {
  const [ativo, setAtivo] = useState<PerfilId>("pf");
  const menor = (l: ItemDaLista[]) => Math.min(...l.map((i) => i.centavos));

  const perfis: Perfil[] = [
    {
      id: "pf", aba: "Pessoa física", rotulo: "Pessoa física", titulo: "CPF e imposto de renda", Icone: User,
      situacoes: ["malha fina ou carta da Receita", "CPF pendente ou suspenso", "declaração atrasada ou DECORE"],
      apartir: "a partir de", centavos: menor(pf), segundaLinha: "pix",
      botao: "Resolver meu CPF", href: "/agendar?plano=pf", verLista: `Ver os ${pf.length} serviços e valores`, itens: pf,
      obs: "Valor por um ano. Cada ano a mais sai com 20% de desconto, avisado antes.",
    },
    {
      id: "mei", aba: "Sou MEI", rotulo: "MEI", titulo: "Microempreendedor", Icone: Store,
      situacoes: ["DAS atrasado ou dívida ativa", "declaração anual (DASN) a fazer", "vontade de fechar ou virar ME"],
      apartir: "por serviço", centavos: menor(mei), segundaLinha: "pix",
      botao: "Regularizar meu MEI", href: "/agendar?plano=pj", verLista: `Ver os ${mei.length} serviços`, itens: mei,
    },
    {
      id: "emp", aba: "Empresa", rotulo: "Empresa", titulo: "Qualquer porte", Icone: Building2,
      situacoes: ["CNPJ inapto ou com dívidas", "empresa para abrir, alterar ou fechar", "certidão ou parcelamento a fazer"],
      apartir: "a partir de", centavos: menor(emp), segundaLinha: "fechado",
      botao: "Resolver minha empresa", href: "/agendar?plano=sob-demanda", verLista: "Ver os serviços e valores", itens: emp,
      obs: "Taxas da Junta e de cartório à parte. Se o caso tiver muitos anos, o adicional é avisado antes e você aprova.",
    },
  ];

  return (
    <div id="planos">
      <nav className={styles.abas} aria-label="Escolha o seu perfil">
        {perfis.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`${styles.aba} ${styles[p.id]} ${ativo === p.id ? styles.ativa : ""}`}
            aria-pressed={ativo === p.id}
            onClick={() => setAtivo(p.id)}
          >
            <span className={styles.bola}><p.Icone size={18} strokeWidth={2} /></span>
            {p.aba}
          </button>
        ))}
      </nav>

      <div className={styles.grade}>
        {perfis.map((p) => (
          <article key={p.id} className={`${styles.card} ${styles[p.id]} ${ativo === p.id ? styles.ativa : ""}`}>
            <div className={styles.faixa}>
              <span className={styles.bolaFaixa}><p.Icone size={22} strokeWidth={2} /></span>
              <div>
                <small>{p.rotulo}</small>
                <strong>{p.titulo}</strong>
              </div>
            </div>
            <div className={styles.corpo}>
              <div className={styles.praVoce}>
                <p>É pra você se tem…</p>
                <ul>
                  {p.situacoes.map((s) => (
                    <li key={s}><i><Check size={12} strokeWidth={3.5} /></i>{s}</li>
                  ))}
                </ul>
              </div>
              <div className={styles.preco}>
                <div>
                  <div className={styles.apartir}>{p.apartir}</div>
                  <div className={styles.valor}><small>R$</small>{reais(p.centavos)}</div>
                  <div className={styles.unico}>pagamento único</div>
                </div>
                <div className={styles.formas}>
                  <b>{parcela(p.centavos)}</b>
                  <br />
                  {p.segundaLinha === "pix" ? <>ou <b>{pix(p.centavos)}</b> no Pix</> : "valor fechado antes"}
                </div>
              </div>
              <Link className={styles.botao} href={p.href}>{p.botao}</Link>
              <p className={styles.gratis}>Antes de pagar, <b>a análise é grátis</b></p>
              <details className={styles.detalhes}>
                <summary>{p.verLista}</summary>
                <div className={styles.lista}>
                  {p.itens.map((i) => (
                    <Link key={i.slug} href={`/servicos/${i.slug}`}>
                      <span>{i.nome}</span>
                      <span>R$ {moeda(i.centavos)} <ChevronRight size={15} /></span>
                    </Link>
                  ))}
                  {p.obs && <p className={styles.obs}>{p.obs}</p>}
                </div>
              </details>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
