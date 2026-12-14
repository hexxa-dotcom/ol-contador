"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ArrowRight, ChevronRight, MessageCircle, Send, UserRound, X } from "lucide-react";
import { OLA_EMAIL } from "@/lib/contato";
import type { FalaChat } from "@/lib/atendente";
import styles from "./chat-site.module.css";

const EVENTO = "oc-abrir-chat";
const GUARDADO = "oc_chat";
const SAUDACAO = "Oi! Eu sou a Clara, da Olá, Contador. Me conta o que está acontecendo com seu imposto de renda, CPF ou MEI, que eu te ajudo a entender e resolver.";
// Os atalhos falam do problema da pessoa, não do nosso serviço.
const ATALHOS = ["Caí na malha fina", "Meu CPF está pendente", "Sou MEI e atrasei o DAS", "Não sei qual é o meu caso"];

type Pedido = { contexto?: string; equipe?: boolean; nome?: string; telefone?: string };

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

// Caminhos do próprio site viram link; o resto continua texto.
function comLinks(texto: string) {
  return texto.split(/(\/(?:descubra|precos|servicos(?:\/[a-z0-9-]+)?|agendar|termos|privacidade|login))\b/g).map((parte, i) =>
    i % 2 ? (
      <a key={i} href={parte} className={styles.linkBotao}>
        {parte === "/descubra" ? "Descobrir meu caso" : parte === "/precos" ? "Ver preços" : parte.startsWith("/servicos/") ? "Ver o serviço" : "Abrir a página"}
        <ArrowRight size={15} aria-hidden="true" />
      </a>
    ) : parte,
  );
}

// No celular, nestas telas o botão fica só com o ícone para não cobrir opções e campos.
const TELAS_DE_PREENCHIMENTO = ["/descubra", "/checkout", "/agendar"];

export function ChatSite() {
  const caminho = usePathname() || "";
  const compacto = TELAS_DE_PREENCHIMENTO.some((t) => caminho.startsWith(t));
  const [aberto, setAberto] = useState(false);
  const [conversa, setConversa] = useState<FalaChat[]>([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const [tela, setTela] = useState<"conversa" | "equipe" | "enviado">("conversa");
  const [aviso, setAviso] = useState("");
  const [contexto, setContexto] = useState("");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [enviando, setEnviando] = useState(false);
  const fim = useRef<HTMLDivElement>(null);

  // A conversa sobrevive à troca de página, só nesta aba.
  useEffect(() => {
    try {
      const salvo = JSON.parse(sessionStorage.getItem(GUARDADO) || "[]");
      if (Array.isArray(salvo)) setConversa(salvo);
    } catch {}
    const abrir = (e: Event) => {
      const d = (e as CustomEvent<Pedido>).detail || {};
      setContexto(d.contexto || "");
      setNome((v) => v || d.nome || "");
      setTelefone((v) => v || d.telefone || "");
      setTela(d.equipe ? "equipe" : "conversa");
      setAberto(true);
    };
    window.addEventListener(EVENTO, abrir);
    return () => window.removeEventListener(EVENTO, abrir);
  }, []);

  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAberto(false);
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [aberto]);

  useEffect(() => {
    fim.current?.scrollIntoView({ block: "nearest" });
  }, [conversa, pensando, aberto, tela, aviso]);

  function guardar(nova: FalaChat[]) {
    setConversa(nova);
    try {
      sessionStorage.setItem(GUARDADO, JSON.stringify(nova.slice(-20)));
    } catch {}
  }

  async function perguntar(pergunta: string) {
    const limpa = pergunta.trim();
    if (!limpa || pensando) return;
    const nova: FalaChat[] = [...conversa, { de: "pessoa", texto: limpa }];
    guardar(nova);
    setTexto("");
    setAviso("");
    setPensando(true);
    window.gtag?.("event", "chat_pergunta", { event_category: "atendimento", event_label: window.location.pathname });
    try {
      const comContexto = contexto ? [{ de: "pessoa" as const, texto: `(Contexto: ${contexto})` }, ...nova] : nova;
      const res = await fetch("/api/chat-site", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ conversa: comContexto }) });
      const corpo = await res.json().catch(() => ({}));
      if (!res.ok || !corpo.resposta) throw new Error(String(res.status));
      guardar([...nova, { de: "atendente", texto: corpo.resposta }]);
      if (corpo.equipe) setAviso("Quer que a equipe responda? Deixe sua mensagem.");
    } catch (e) {
      setAviso((e as Error).message === "429" ? "Muitas perguntas em pouco tempo. Deixe sua mensagem que a equipe responde." : "O assistente está indisponível agora. Deixe sua mensagem que a equipe responde.");
    } finally {
      setPensando(false);
    }
  }

  async function enviarParaEquipe(e: React.FormEvent) {
    e.preventDefault();
    if (nome.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setAviso("Informe seu nome e um e-mail válido.");
    if (mensagem.trim().length < 5) return setAviso("Escreva sua dúvida.");
    setAviso("");
    setEnviando(true);
    const historico = conversa.slice(-6).map((f) => `${f.de === "pessoa" ? "Pessoa" : "Assistente"}: ${f.texto}`).join("\n");
    const completa = [`CHAT DO SITE (${window.location.pathname})`, contexto, mensagem.trim().slice(0, 900), historico && `--- Conversa com o assistente ---\n${historico}`]
      .filter(Boolean)
      .join("\n")
      .slice(0, 2000);
    try {
      const res = await fetch("/api/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nome, email: email.trim(), telefone, servicoSlug: "chat-site", mensagem: completa }) });
      if (!res.ok) throw new Error();
      window.gtag?.("event", "chat_mensagem_equipe", { event_category: "atendimento" });
      setMensagem("");
      setTela("enviado");
    } catch {
      setAviso(`Não consegui enviar agora. Escreva para ${OLA_EMAIL}.`);
    } finally {
      setEnviando(false);
    }
  }

  if (!aberto)
    return (
      <button type="button" className={compacto ? `${styles.balao} ${styles.compacto}` : styles.balao} aria-label="Dúvidas? Abrir o chat" aria-haspopup="dialog" onClick={() => { setContexto(""); setTela("conversa"); setAberto(true); }}>
        <MessageCircle size={24} aria-hidden="true" />
        <span>Dúvidas?</span>
      </button>
    );

  return (
    <div className={styles.janela} role="dialog" aria-label="Chat de atendimento">
      <header className={styles.topo}>
        <div className={styles.quem}>
          <span className={styles.foto} aria-hidden="true"><img src="/logo-white.svg" alt="" /></span>
          <div>
            <b>{tela === "conversa" ? "Clara · Olá, Contador" : "Falar com a equipe"}</b>
            <small>
              {tela === "conversa" ? <><i className={styles.online} aria-hidden="true" />Assistente com IA · responde na hora</> : "Contadores respondem por e-mail em até 48 horas úteis"}
            </small>
          </div>
        </div>
        <button type="button" aria-label="Fechar o chat" onClick={() => setAberto(false)}><X size={20} /></button>
      </header>

      {tela === "conversa" && (
        <>
          <div className={styles.corpo} aria-live="polite">
            <p className={styles.dele}>{SAUDACAO}</p>
            {conversa.map((f, i) => (
              <p key={i} className={f.de === "pessoa" ? styles.minha : styles.dele}>{f.de === "pessoa" ? f.texto : comLinks(f.texto)}</p>
            ))}
            {pensando && <p className={`${styles.dele} ${styles.digitando}`} aria-label="Clara está escrevendo"><span /><span /><span /></p>}
            {aviso && <p className={styles.aviso}>{aviso}</p>}
            {!conversa.length && (
              <div className={styles.atalhos}>
                {ATALHOS.map((a) => (
                  <button key={a} type="button" onClick={() => void perguntar(a)}>
                    {a}
                    <ChevronRight size={18} aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
            <div ref={fim} />
          </div>
          <form className={styles.escrever} onSubmit={(e) => { e.preventDefault(); void perguntar(texto); }}>
            <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={600} placeholder="Escreva sua dúvida" aria-label="Sua dúvida" />
            <button type="submit" aria-label="Enviar" disabled={pensando || !texto.trim()}><Send size={18} /></button>
          </form>
          <button type="button" className={styles.equipe} onClick={() => { setAviso(""); setMensagem((m) => m || [...conversa].reverse().find((f) => f.de === "pessoa")?.texto || ""); setTela("equipe"); }}>
            <UserRound size={16} aria-hidden="true" />
            Falar com a equipe
          </button>
          <p className={styles.nota}>Não envie CPF, senhas ou documentos aqui. <a href="/privacidade">Privacidade</a></p>
        </>
      )}

      {tela === "equipe" && (
        <form className={styles.formulario} onSubmit={enviarParaEquipe}>
          <label>Seu nome<input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" /></label>
          <label>Seu e-mail (é por onde respondemos)<input value={email} onChange={(e) => setEmail(e.target.value)} inputMode="email" autoComplete="email" /></label>
          <label>WhatsApp (se quiser)<input value={telefone} onChange={(e) => setTelefone(e.target.value)} inputMode="tel" autoComplete="tel" /></label>
          <label>Sua mensagem<textarea value={mensagem} onChange={(e) => setMensagem(e.target.value)} rows={4} maxLength={900} /></label>
          {aviso && <p className={styles.aviso}>{aviso}</p>}
          <button type="submit" className={styles.enviar} disabled={enviando}>{enviando ? "Enviando…" : "Enviar mensagem"}</button>
          <button type="button" className={styles.voltar} onClick={() => { setAviso(""); setTela("conversa"); }}>Voltar ao assistente</button>
        </form>
      )}

      {tela === "enviado" && (
        <div className={styles.formulario} role="status">
          <b>Mensagem recebida.</b>
          <p>A equipe responde em até 48 horas úteis no e-mail {email}. Vale olhar também a caixa de spam.</p>
          <button type="button" className={styles.enviar} onClick={() => { setTela("conversa"); setAberto(false); }}>Fechar</button>
        </div>
      )}
    </div>
  );
}
