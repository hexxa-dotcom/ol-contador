"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card } from "@/components/ui/primitives";

type Lead = { id: number; nome: string; email: string | null; telefone: string | null; mensagem: string | null; status: string; created_at: string };
type Pendente = { id: number; created_at: string; valor_cents: number; billing_type: string | null; nome: string; telefone: string; email: string; assunto: string };

const data = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

function linkWhatsApp(telefone: string, nome: string) {
  const d = telefone.replace(/\D/g, "");
  const numero = d.length <= 11 ? `55${d}` : d;
  return `https://wa.me/${numero}?text=${encodeURIComponent(`Olá, ${nome.split(" ")[0]}, tudo bem? Aqui é do Olá, Contador. `)}`;
}

function Contato({ nome, telefone, email }: { nome: string; telefone: string; email: string }) {
  return (
    <p style={{ margin: "4px 0", display: "flex", gap: 12, flexWrap: "wrap" }}>
      <strong>{nome || "Sem nome"}</strong>
      {telefone && <a href={linkWhatsApp(telefone, nome)} target="_blank" rel="noopener noreferrer">WhatsApp {telefone}</a>}
      {email && <a href={`mailto:${email}`}>{email}</a>}
    </p>
  );
}

function Responder({ email, enviar }: { email: string; enviar: (texto: string) => Promise<boolean> }) {
  const [texto, setTexto] = useState("");
  const [estado, setEstado] = useState<"" | "enviando" | "enviado" | "erro">("");
  return (
    <form
      style={{ display: "grid", gap: 8, margin: "8px 0", justifyItems: "start" }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (texto.trim().length < 2) return;
        setEstado("enviando");
        const ok = await enviar(texto);
        if (ok) setTexto("");
        setEstado(ok ? "enviado" : "erro");
      }}
    >
      <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} maxLength={4000} placeholder={`Responder para ${email}`} aria-label={`Resposta para ${email}`} style={{ width: "100%", padding: 10, borderRadius: 8, font: "inherit" }} />
      <Button type="submit" disabled={estado === "enviando" || texto.trim().length < 2}>{estado === "enviando" ? "Enviando…" : "Enviar resposta por e-mail"}</Button>
      {estado === "enviado" && <small role="status">Resposta enviada.</small>}
      {estado === "erro" && <small role="alert">Não consegui enviar. Tente de novo.</small>}
    </form>
  );
}

export function ContatosView() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [pendentes, setPendentes] = useState<Pendente[]>([]);
  const [estado, setEstado] = useState<"carregando" | "ok" | "erro">("carregando");

  const carregar = useCallback(async () => {
    try {
      const res = await fetch("/api/contatos", { cache: "no-store" });
      if (!res.ok) throw new Error();
      const body = await res.json();
      setLeads(body.leads);
      setPendentes(body.naoConcluidas);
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

  const novos = leads.filter((l) => l.status === "novo");
  const respondidos = leads.filter((l) => l.status !== "novo");

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <h1>Mensagens do site</h1>
      {estado === "carregando" && <p>Carregando…</p>}
      {estado === "erro" && <p role="alert">Não consegui carregar ou salvar. <Button onClick={() => void carregar()}>Tentar de novo</Button></p>}
      {estado === "ok" && (
        <>
          <h2>Sem resposta ({novos.length})</h2>
          {!novos.length && <p>Nenhum contato esperando.</p>}
          {[...novos, ...respondidos].map((l) => (
            <Card key={l.id} style={{ padding: 16, opacity: l.status === "novo" ? 1 : 0.6 }}>
              <Badge>{l.status === "novo" ? "Novo" : "Respondido"}</Badge> <small>{data(l.created_at)}</small>
              <Contato nome={l.nome} telefone={l.telefone || ""} email={l.email || ""} />
              <p style={{ whiteSpace: "pre-wrap" }}>{l.mensagem}</p>
              {l.email && <Responder email={l.email} enviar={(texto) => responder(l.id, texto)} />}
              <Button onClick={() => void marcar(l.id, l.status === "novo")}>{l.status === "novo" ? "Marcar como respondido" : "Reabrir"}</Button>
            </Card>
          ))}
          <h2>Compras não concluídas ({pendentes.length})</h2>
          {pendentes.map((p) => (
            <Card key={p.id} style={{ padding: 16 }}>
              <small>{data(p.created_at)} · {p.billing_type === "PIX" ? "Pix" : "Cartão"} · {(p.valor_cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} {p.assunto && `· ${p.assunto}`}</small>
              <Contato nome={p.nome} telefone={p.telefone} email={p.email} />
            </Card>
          ))}
        </>
      )}
    </div>
  );
}
