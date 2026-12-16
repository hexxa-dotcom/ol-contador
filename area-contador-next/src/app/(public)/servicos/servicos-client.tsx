"use client";

import { useState, useMemo, useRef } from "react";
import Link from "next/link";
import { Search, User, Store, Building2, ChevronRight } from "lucide-react";
import type { ServicoItem, CategoriaServico } from "@/lib/servicos";
import l from "./lista.module.css";

interface ServicosClientProps {
  servicos: ServicoItem[];
}

export function ServicosClient({ servicos }: ServicosClientProps) {
  const [busca, setBusca] = useState("");
  const [categoriaAtiva, setCategoriaAtivaBruto] = useState<string>("todos");
  const gradeRef = useRef<HTMLDivElement>(null);
  // No celular os filtros ficam presos no topo: ao trocar de categoria lá
  // embaixo, volta para o começo da lista em vez de cair perto do rodapé.
  const setCategoriaAtiva = (cat: string) => {
    setCategoriaAtivaBruto(cat);
    const grade = gradeRef.current;
    if (grade && grade.getBoundingClientRect().top < 0) {
      requestAnimationFrame(() => window.scrollTo({ top: window.scrollY + grade.getBoundingClientRect().top - 150 }));
    }
  };

  // Contadores por categoria
  const contagens = useMemo(() => {
    return {
      todos: servicos.length,
      "pessoa-fisica": servicos.filter((s) => s.categorySlug === "pessoa-fisica").length,
      mei: servicos.filter((s) => s.categorySlug === "mei").length,
      "pequenas-empresas": servicos.filter((s) => s.categorySlug === "pequenas-empresas").length,
    };
  }, [servicos]);

  // Filtro dinâmico
  const servicosFiltrados = useMemo(() => {
    const termo = busca.toLowerCase().trim();
    return servicos.filter((s) => {
      const matchCategoria = categoriaAtiva === "todos" || s.categorySlug === categoriaAtiva;
      if (!matchCategoria) return false;

      if (!termo) return true;

      const matchTexto = 
        s.title.toLowerCase().includes(termo) ||
        s.subtitle.toLowerCase().includes(termo) ||
        s.description.toLowerCase().includes(termo) ||
        s.excerpt.toLowerCase().includes(termo) ||
        s.tags.some((t) => t.toLowerCase().includes(termo)) ||
        s.oQueEstaIncluso.some((inc) => inc.toLowerCase().includes(termo));

      return matchTexto;
    });
  }, [servicos, busca, categoriaAtiva]);

  const money = (cents: number) => 
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(cents / 100);

  return (
    <div className={l.raiz}>
      <div className={l.controles}>
        <label className={l.busca}>
          <Search size={19} />
          <input
            type="text"
            placeholder="Qual serviço você precisa? Ex.: malha fina, DECORE, baixa de CNPJ"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </label>
        <div className={l.filtros}>
          {([
            ["todos", "Todos", null],
            ["pessoa-fisica", "Pessoa física", User],
            ["mei", "MEI", Store],
            ["pequenas-empresas", "Empresa", Building2],
          ] as const).map(([id, nome, Icone]) => (
            <button
              key={id}
              type="button"
              className={`${l.filtro} ${l[id] ?? ""} ${categoriaAtiva === id ? l.ativo : ""}`}
              aria-pressed={categoriaAtiva === id}
              onClick={() => setCategoriaAtiva(id)}
            >
              {Icone && <Icone size={15} />}
              {nome}
              <span>{contagens[id]}</span>
            </button>
          ))}
        </div>
      </div>

      <div ref={gradeRef} className={l.grade}>
        {servicosFiltrados.length > 0 ? (
          servicosFiltrados.map((item) => {
            const Icone = item.categorySlug === "pessoa-fisica" ? User : item.categorySlug === "mei" ? Store : Building2;
            const sobMedida = item.categorySlug === "pequenas-empresas";
            return (
              <Link key={item.slug} href={`/servicos/${item.slug}`} className={`${l.item} ${l[item.categorySlug] ?? ""}`}>
                <span className={l.icone}><Icone size={20} /></span>
                <span className={l.textos}>
                  <h2>{item.shortTitle}</h2>
                  <small>{item.excerpt}</small>
                </span>
                <span className={l.preco}>
                  <em>{sobMedida ? "a partir de" : item.prazo.replace(/^Em /, "em ")}</em>
                  <b>{money(item.priceCents)}</b>
                </span>
                <ChevronRight size={18} className={l.seta} />
              </Link>
            );
          })
        ) : (
          <div className={l.vazio}>
            <h3>Nenhum serviço encontrado</h3>
            <p>Não achamos nada com &quot;{busca}&quot;. A gente atende qualquer caso: pergunte à Clara no chat ou veja os preços.</p>
            <Link href="/precos">Ver os preços</Link>
          </div>
        )}
      </div>
    </div>
  );
}
