"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { LayoutGrid, List, MessageCircle, Mail, Reply, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/primitives";

type Lead = { id: number; nome: string; email: string | null; telefone: string | null; mensagem: string | null; status: string; created_at: string };
type Pendente = { id: number; created_at: string; valor_cents: number; billing_type: string | null; nome: string; telefone: string; email: string; assunto: string };
type Aba = "novos" | "respondidos" | "compras";
type Ordem = "antigas" | "recentes";

const FUSO = "America/Sao_Paulo";
const dataCompleta = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

function haQuanto(iso: string) {
  const minutos = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutos < 1) return "agora há pouco";
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.round(horas / 24);
  if (dias < 30) return `há ${dias} dia${dias === 1 ? "" : "s"}`;
  const meses = Math.round(dias / 30);
  if (meses < 12) return `há ${meses} ${meses === 1 ? "mês" : "meses"}`;
  return `há ${Math.round(meses / 12)} ano(s)`;
}

function iniciais(nome: string) {
  const partes = nome.replace(/@.*/, "").trim().split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] || "?") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}

function linkWhatsApp(telefone: string, nome: string) {
  const d = telefone.replace(/\D/g, "");
  const numero = d.length <= 11 ? `55${d}` : d;
  return `https://wa.me/${numero}?text=${encodeURIComponent(`Olá, ${nome.split(" ")[0]}, tudo bem? Aqui é do Olá, Contador. `)}`;
}

/** A resposta enviada pelo painel fica colada na mensagem; aqui separamos as duas. */
function separarResposta(texto: string) {
  const corte = texto.indexOf("--- Resposta enviada");
  if (corte < 0) return { original: texto.trim(), respostas: "" };
  return { original: texto.slice(0, corte).trim(), respostas: texto.slice(corte).trim() };
}

function Contatos({ nome, telefone, email }: { nome: string; telefone?: string | null; email?: string | null }) {
  if (!telefone && !email) return null;
  return (
    <div className="contato-chips">
      {telefone && (
        <a href={linkWhatsApp(telefone, nome)} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={13} /> {telefone}
        </a>
      )}
      {email && (
        <a href={`mailto:${email}`}>
          <Mail size={13} /> {email}
        </a>
      )}
    </div>
  );
}

function Responder({ email, enviar }: { email: string; enviar: (texto: string) => Promise<boolean> }) {
  const [texto, setTexto] = useState("");
  const [estado, setEstado] = useState<"" | "enviando" | "enviado" | "erro">("");
  return (
    <form
      className="contato-responder"
      onSubmit={async (e) => {
        e.preventDefault();
        if (texto.trim().length < 2) return;
        setEstado("enviando");
        const ok = await enviar(texto);
        if (ok) setTexto("");
        setEstado(ok ? "enviado" : "erro");
      }}
    >
      <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={4} maxLength={4000} placeholder={`Responder para ${email}`} aria-label={`Resposta para ${email}`} />
      <div>
        <Button type="submit" disabled={estado === "enviando" || texto.trim().length < 2}>{estado === "enviando" ? "Enviando…" : "Enviar por e-mail"}</Button>
        {estado === "enviado" && <small role="status">Resposta enviada.</small>}
        {estado === "erro" && <small role="alert">Não consegui enviar. Tente de novo.</small>}
      </div>
    </form>
  );
}

function Cartao({ lead, posicao, ehAdmin, onMarcar, onResponder, onExcluir }: {
  lead: Lead;
  posicao?: number;
  ehAdmin: boolean;
  onMarcar: () => void;
  onResponder: (texto: string) => Promise<boolean>;
  onExcluir: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [respondendo, setRespondendo] = useState(false);
  const novo = lead.status === "novo";
  const { original, respostas } = separarResposta(lead.mensagem || "");
  const longa = original.length > 220 || original.split("\n").length > 4;
  return (
    <article className={`contato-cartao ${novo ? "novo" : "respondido"}`}>
      <header>
        <span className="contato-avatar">{iniciais(lead.nome)}</span>
        <div>
          <strong>{lead.nome || "Sem nome"}</strong>
          <small title={dataCompleta(lead.created_at)}>{haQuanto(lead.created_at)} · {dataCompleta(lead.created_at)}</small>
        </div>
        {posicao ? <span className="contato-posicao" title="Ordem de chegada">{posicao}º</span> : <span className="contato-selo">Respondido</span>}
      </header>
      <p className={`contato-texto ${aberto ? "aberto" : ""}`}>{original || "(sem texto)"}</p>
      {longa && (
        <button type="button" className="contato-mais" onClick={() => setAberto((v) => !v)}>
          {aberto ? "Mostrar menos" : "Ler tudo"}
        </button>
      )}
      {respostas && aberto && <p className="contato-respostas">{respostas}</p>}
      {respostas && !aberto && <small className="contato-tem-resposta">Já tem resposta enviada</small>}
      <Contatos nome={lead.nome} telefone={lead.telefone} email={lead.email} />
      {respondendo && lead.email && <Responder email={lead.email} enviar={onResponder} />}
      <footer>
        {lead.email && (
          <Button className="secondary compact" onClick={() => setRespondendo((v) => !v)}>
            <Reply size={14} /> {respondendo ? "Fechar" : "Responder"}
          </Button>
        )}
        <Button className="secondary compact" onClick={onMarcar}>{novo ? "Já respondi" : "Reabrir"}</Button>
        {ehAdmin && (
          <button type="button" className="contato-excluir" onClick={onExcluir} aria-label={`Excluir mensagem de ${lead.nome}`} title="Excluir (só administrador)">
            <Trash2 size={15} />
          </button>
        )}
      </footer>
    </article>
  );
}

function Linha({ lead, numero, ehAdmin, onMarcar, onResponder, onExcluir }: {
  lead: Lead;
  numero: number;
  ehAdmin: boolean;
  onMarcar: () => void;
  onResponder: (texto: string) => Promise<boolean>;
  onExcluir: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const novo = lead.status === "novo";
  const { original, respostas } = separarResposta(lead.mensagem || "");
  return (
    <li className={`contato-linha ${novo ? "novo" : "respondido"} ${aberto ? "aberta" : ""}`}>
      <div className="contato-linha-topo">
        <span className="contato-numero">{numero}</span>
        <button type="button" className="contato-linha-resumo" onClick={() => setAberto((v) => !v)} aria-expanded={aberto}>
          <strong>{lead.nome || "Sem nome"}</strong>
          <span>{original.replace(/\s+/g, " ") || "(sem texto)"}</span>
        </button>
        <span className={`contato-selo ${novo ? "pendente" : ""}`}>{novo ? "Novo" : "Respondido"}</span>
        <time className="contato-quando" title={dataCompleta(lead.created_at)} dateTime={lead.created_at}>{haQuanto(lead.created_at)}</time>
        {ehAdmin && (
          <button type="button" className="contato-excluir" onClick={onExcluir} aria-label={`Excluir mensagem de ${lead.nome}`} title="Excluir (só administrador)">
            <Trash2 size={15} />
          </button>
        )}
      </div>
      {aberto && (
        <div className="contato-linha-detalhe">
          <small>{dataCompleta(lead.created_at)}</small>
          <p className="contato-texto aberto">{original || "(sem texto)"}</p>
          {respostas && <p className="contato-respostas">{respostas}</p>}
          <Contatos nome={lead.nome} telefone={lead.telefone} email={lead.email} />
          {lead.email && <Responder email={lead.email} enviar={onResponder} />}
          <div className="contato-linha-acoes">
            <Button className="secondary compact" onClick={onMarcar}>{novo ? "Já respondi" : "Reabrir"}</Button>
          </div>
        </div>
      )}
    </li>
  );
}

export function ContatosView() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [pendentes, setPendentes] = useState<Pendente[]>([]);
  const [ehAdmin, setEhAdmin] = useState(false);
  const [estado, setEstado] = useState<"carregando" | "ok" | "erro">("carregando");
  const [aba, setAba] = useState<Aba>("novos");
  const [ordem, setOrdem] = useState<Record<Aba, Ordem>>({ novos: "antigas", respondidos: "recentes", compras: "recentes" });
  const [busca, setBusca] = useState("");
  const [visao, setVisao] = useState<"blocos" | "lista">("blocos");
  useEffect(() => {
    const salva = window.localStorage.getItem("contatos-visao");
    if (salva === "lista" || salva === "blocos") setVisao(salva);
  }, []);
  function trocarVisao(nova: "blocos" | "lista") {
    setVisao(nova);
    window.localStorage.setItem("contatos-visao", nova);
  }

  const carregar = useCallback(async () => {
    try {
      const res = await fetch("/api/contatos", { cache: "no-store" });
      if (!res.ok) throw new Error();
      const body = await res.json();
      setLeads(body.leads);
      setPendentes(body.naoConcluidas);
      setEhAdmin(Boolean(body.ehAdmin));
      setEstado("ok");
    } catch {
      setEstado("erro");
    }
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  async function marcar(id: number, respondido: boolean) {
    const res = await fetch("/api/contatos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, respondido }) });
    if (res.ok) void carregar();
    else setEstado("erro");
  }

  async function responder(id: number, resposta: string) {
    const res = await fetch("/api/contatos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, resposta }) }).catch(() => null);
    if (!res?.ok) return false;
    void carregar();
    return true;
  }

  async function excluir(lead: Lead) {
    if (!window.confirm(`Excluir de vez a mensagem de ${lead.nome || "este contato"}? Isso não pode ser desfeito.`)) return;
    const res = await fetch("/api/contatos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: lead.id, excluir: true }) }).catch(() => null);
    if (res?.ok) setLeads((itens) => itens.filter((item) => item.id !== lead.id));
    else window.alert("Não foi possível excluir. Tente de novo.");
  }

  const termo = busca.trim().toLowerCase();
  const filtra = (...campos: (string | null | undefined)[]) => !termo || campos.some((c) => (c || "").toLowerCase().includes(termo));
  const ordenar = <T extends { created_at: string }>(lista: T[], modo: Ordem) =>
    [...lista].sort((a, b) => (modo === "antigas" ? 1 : -1) * (new Date(a.created_at).getTime() - new Date(b.created_at).getTime()));

  const novos = useMemo(() => leads.filter((l) => l.status === "novo"), [leads]);
  const respondidos = useMemo(() => leads.filter((l) => l.status !== "novo"), [leads]);
  const lista = useMemo(() => {
    const base = aba === "novos" ? novos : respondidos;
    return ordenar(base.filter((l) => filtra(l.nome, l.email, l.telefone, l.mensagem)), ordem[aba]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aba, novos, respondidos, ordem, termo]);
  const listaCompras = useMemo(
    () => ordenar(pendentes.filter((p) => filtra(p.nome, p.email, p.telefone, p.assunto)), ordem.compras),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pendentes, ordem, termo],
  );

  const abas: { id: Aba; rotulo: string; total: number }[] = [
    { id: "novos", rotulo: "Sem resposta", total: novos.length },
    { id: "respondidos", rotulo: "Respondidos", total: respondidos.length },
    { id: "compras", rotulo: "Compras não concluídas", total: pendentes.length },
  ];

  return (
    <div className="contatos-view">
      <div className="contatos-topo">
        <div>
          <h1>Mensagens do site</h1>
          <p>Quem escreveu pelo formulário do site e quem começou uma compra e não terminou.</p>
        </div>
        <div className="contatos-ferramentas">
          <label className="search-field">
            <Search size={15} />
            <input className="input" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, e-mail ou texto" aria-label="Buscar mensagens" />
          </label>
          <div className="contatos-visao" role="group" aria-label="Modo de visualização">
            <button type="button" className={visao === "blocos" ? "ativa" : ""} onClick={() => trocarVisao("blocos")} aria-pressed={visao === "blocos"}><LayoutGrid size={14} /> Blocos</button>
            <button type="button" className={visao === "lista" ? "ativa" : ""} onClick={() => trocarVisao("lista")} aria-pressed={visao === "lista"}><List size={14} /> Lista</button>
          </div>
          <select className="input" value={ordem[aba]} onChange={(e) => setOrdem({ ...ordem, [aba]: e.target.value as Ordem })} aria-label="Ordem das mensagens">
            <option value="antigas">Mais antigas primeiro</option>
            <option value="recentes">Mais recentes primeiro</option>
          </select>
        </div>
      </div>
      <div className="tabs" role="tablist" aria-label="Tipo de mensagem">
        {abas.map((item) => (
          <button key={item.id} role="tab" aria-selected={aba === item.id} className={aba === item.id ? "active" : ""} onClick={() => setAba(item.id)}>
            {item.rotulo} <span className={`capsule-count ${item.total && item.id === "novos" ? "has-items" : ""}`}>{item.total}</span>
          </button>
        ))}
      </div>

      {estado === "carregando" && <p className="contatos-aviso">Carregando…</p>}
      {estado === "erro" && <p className="contatos-aviso" role="alert">Não consegui carregar ou salvar. <Button className="secondary compact" onClick={() => void carregar()}>Tentar de novo</Button></p>}
      {estado === "ok" && aba !== "compras" && (
        lista.length ? (
          visao === "lista" ? (
            <ol className="contatos-lista">
              {lista.map((l, i) => (
                <Linha
                  key={l.id}
                  lead={l}
                  numero={i + 1}
                  ehAdmin={ehAdmin}
                  onMarcar={() => void marcar(l.id, l.status === "novo")}
                  onResponder={(texto) => responder(l.id, texto)}
                  onExcluir={() => void excluir(l)}
                />
              ))}
            </ol>
          ) : (
          <div className="contatos-grade">
            {lista.map((l, i) => (
              <Cartao
                key={l.id}
                lead={l}
                posicao={aba === "novos" ? i + 1 : undefined}
                ehAdmin={ehAdmin}
                onMarcar={() => void marcar(l.id, l.status === "novo")}
                onResponder={(texto) => responder(l.id, texto)}
                onExcluir={() => void excluir(l)}
              />
            ))}
          </div>
          )
        ) : (
          <p className="contatos-aviso">{termo ? "Nada encontrado com essa busca." : aba === "novos" ? "Nenhum contato esperando resposta." : "Nenhuma mensagem respondida ainda."}</p>
        )
      )}
      {estado === "ok" && aba === "compras" && (
        listaCompras.length ? (
          visao === "lista" ? (
            <ol className="contatos-lista">
              {listaCompras.map((p, i) => (
                <li className="contato-linha" key={p.id}>
                  <div className="contato-linha-topo">
                    <span className="contato-numero">{i + 1}</span>
                    <div className="contato-linha-resumo estatico">
                      <strong>{p.nome || "Sem nome"}</strong>
                      <span>{(p.valor_cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}{p.assunto ? ` · ${p.assunto}` : ""}</span>
                    </div>
                    <span className="contato-selo atencao">{p.billing_type === "PIX" ? "Pix" : "Cartão"}</span>
                    <time className="contato-quando" title={dataCompleta(p.created_at)} dateTime={p.created_at}>{haQuanto(p.created_at)}</time>
                  </div>
                  <div className="contato-linha-detalhe fixo"><Contatos nome={p.nome} telefone={p.telefone} email={p.email} /></div>
                </li>
              ))}
            </ol>
          ) : (
          <div className="contatos-grade">
            {listaCompras.map((p) => (
              <article className="contato-cartao" key={p.id}>
                <header>
                  <span className="contato-avatar">{iniciais(p.nome || "?")}</span>
                  <div>
                    <strong>{p.nome || "Sem nome"}</strong>
                    <small title={dataCompleta(p.created_at)}>{haQuanto(p.created_at)} · {dataCompleta(p.created_at)}</small>
                  </div>
                  <span className="contato-selo atencao">{p.billing_type === "PIX" ? "Pix" : "Cartão"}</span>
                </header>
                <p className="contato-texto aberto">
                  {(p.valor_cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                  {p.assunto ? ` · ${p.assunto}` : ""}
                </p>
                <Contatos nome={p.nome} telefone={p.telefone} email={p.email} />
              </article>
            ))}
          </div>
          )
        ) : (
          <p className="contatos-aviso">{termo ? "Nada encontrado com essa busca." : "Nenhuma compra parada."}</p>
        )
      )}
    </div>
  );
}
