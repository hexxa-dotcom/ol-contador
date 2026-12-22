"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, Siren } from "lucide-react";
import { AbrirChat } from "@/components/chat-site";
import { ICONES } from "./descubra/icones";
import v from "./vendas.module.css";

export type CasoDaCapa = { tema: string; id: string; titulo: string; centavos: number; aPartir: boolean; prazo: string; principal: boolean; urgente: boolean };

const FILTROS = [
  { id: "principais", nome: "Principais" },
  { id: "cpf", nome: "CPF e renda" },
  { id: "ir", nome: "Imposto de renda" },
  { id: "mei", nome: "MEI" },
  { id: "empresa", nome: "Empresa" },
  { id: "urgente", nome: "Tenho urgência" },
];
const reais = (c: number) => (c / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

// Porta de entrada da capa: os filtros mudam os casos, e cada caso já mostra
// preço e prazo e entra no atendimento guiado no ponto certo.
export function Resolver({ casos }: { casos: CasoDaCapa[] }) {
  const [filtro, setFiltro] = useState("principais");
  const lista = casos.filter((c) => (filtro === "principais" ? c.principal : filtro === "urgente" ? c.urgente : c.tema === filtro));

  return (
    <section id="resolver" className={v.resolver}>
      <h2>O que você precisa resolver?</h2>
      <p className={v.resolverSub}>Toque no seu caso e veja preço, prazo e documentos.</p>
      <div className={v.filtros} role="group" aria-label="Filtrar por assunto">
        {FILTROS.map((f) => (
          <button key={f.id} type="button" className={`${v.filtro} ${f.id === "urgente" ? v.filtroUrgente : ""}`} aria-pressed={filtro === f.id} onClick={() => setFiltro(f.id)}>
            {f.id === "urgente" && <Siren size={15} aria-hidden="true" />}{f.nome}
          </button>
        ))}
      </div>
      <div key={filtro} className={v.gradeCasos}>
        {lista.map((c, i) => {
          const Icone = ICONES[c.tema];
          return (
            <Link key={`${c.tema}-${c.id}`} prefetch={false} href={`/descubra?tema=${c.tema}&caso=${c.id}`} className={`${v.cartaoCaso} ${v[c.tema] ?? ""}`} style={{ animationDelay: `${i * 35}ms` }}>
              <span className={v.cartaoIcone}><Icone size={20} aria-hidden="true" /></span>
              <b>{c.titulo}</b>
              <span className={v.cartaoPe}>
                <span>{c.aPartir ? "desde " : ""}<strong>R$ {reais(c.centavos)}</strong></span>
                <span><Clock size={13} aria-hidden="true" /> {c.prazo}</span>
              </span>
              <ArrowRight className={v.cartaoSeta} size={17} aria-hidden="true" />
            </Link>
          );
        })}
      </div>
      {filtro === "urgente" && (
        <p className={v.avisoUrgente}><Siren size={18} aria-hidden="true" /><span>Tem prazo vencendo? <a href="#formas">Veja o atendimento com horário marcado</a>.</span></p>
      )}
      <p className={v.outro}>Não achou o seu caso? <AbrirChat contexto="Não achou o caso nos filtros da capa.">Pergunte no WhatsApp, é grátis</AbrirChat></p>
    </section>
  );
}
