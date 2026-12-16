"use client";

import { DuvidaChamada } from "@/components/duvida-chamada";
import { OQueCobre } from "@/components/o-que-cobre";
import Link from "next/link";
import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Briefcase, CalendarCheck, Check, ChevronRight, Clock, MessageCircle } from "lucide-react";
import { AbrirChat } from "@/components/chat-site";
import { ICONES } from "./icones";
import { TEMAS, URGENCIAS } from "./roteiro";
import styles from "./guia.module.css";

export type Resposta = {
  titulo: string;
  explicacao: string;
  documentos: string[];
  prazo: string;
  duvidas: { question: string; answer: string }[];
  plano: string;
  precoCents: number;
  sobMedida: boolean;
  precoAgendadoCents: number | null;
  pedido: { servicoId: string; servicoNome: string; precoCents: number; assuntoId: string | null } | null;
};

function reais(cents: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}

export function Guia({ respostas }: { respostas: Record<string, Resposta> }) {
  const params = useSearchParams();
  return <Tela respostas={respostas} params={params} />;
}

// A primeira pergunta já vem pronta do servidor, para aparecer na hora e ser
// lida pelos buscadores.
export function GuiaInicial({ respostas }: { respostas: Record<string, Resposta> }) {
  return <Tela respostas={respostas} params={new URLSearchParams()} />;
}

function Tela({ respostas, params }: { respostas: Record<string, Resposta>; params: { get(nome: string): string | null } }) {
  const router = useRouter();
  const tema = TEMAS.find((t) => t.id === params.get("tema")) || null;
  const caso = tema?.casos.find((c) => c.id === params.get("caso")) || null;
  const urgencia = URGENCIAS.find((u) => u.id === params.get("urg")) || null;
  const resposta = caso && urgencia ? respostas[caso.slug] : null;
  const passo = resposta ? 4 : caso ? 3 : tema ? 2 : 1;

  // A cada passo, volta ao começo do conteúdo (no celular a lista é comprida).
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [passo]);

  const ir = (query: string) => router.push(query ? `/descubra?${query}` : "/descubra", { scroll: false });
  const voltar = () => ir(passo === 4 ? `tema=${tema!.id}&caso=${caso!.id}` : passo === 3 ? `tema=${tema!.id}` : "");

  const urlAgendar = resposta && caso && urgencia ? `/agendar?plano=${resposta.plano}&assunto=${caso.assunto}&caso=${caso.slug}&urg=${urgencia.id}` : "/agendar";

  return (
    <div className={styles.pagina}>
      <div className={styles.caixa}>
        <div className={styles.barra} role="progressbar" aria-valuemin={1} aria-valuemax={4} aria-valuenow={passo} aria-label="Andamento">
          {[1, 2, 3, 4].map((n) => (
            <span key={n} className={n <= passo ? styles.cheio : undefined} />
          ))}
        </div>
        {passo > 1 && (
          <button type="button" className={styles.voltar} onClick={voltar}>
            <ArrowLeft size={16} aria-hidden="true" /> Voltar
          </button>
        )}

        {passo === 1 && (
          <>
            <h1 className={styles.titulo}>Descubra o que você precisa</h1>
            <p className={styles.sub}>Toque no assunto. São três perguntas rápidas e você vê preço, prazo e documentos.</p>
            <div className={styles.lista}>
              {TEMAS.map((t) => {
                const Icone = ICONES[t.id] || Briefcase;
                return (
                  <button key={t.id} type="button" className={styles.opcao} onClick={() => ir(`tema=${t.id}`)}>
                    <span className={styles.icone}><Icone size={22} aria-hidden="true" /></span>
                    <span className={styles.texto}>
                      <b>{t.titulo}</b>
                      <small>{t.resumo}</small>
                    </span>
                    <ChevronRight size={20} aria-hidden="true" />
                  </button>
                );
              })}
              <AbrirChat className={styles.opcao} contexto="Está no quiz e o caso não está nas opções.">
                <span className={styles.icone}><MessageCircle size={22} aria-hidden="true" /></span>
                <span className={styles.texto}>
                  <b>Meu caso é outro ou não sei explicar</b>
                  <small>Conte para a gente no WhatsApp</small>
                </span>
                <ChevronRight size={20} aria-hidden="true" />
              </AbrirChat>
            </div>
          </>
        )}

        {passo === 2 && tema && (
          <>
            <h1 className={styles.titulo}>{tema.pergunta}</h1>
            <div className={styles.lista}>
              {tema.casos.map((c) => (
                <button key={c.id} type="button" className={styles.opcao} onClick={() => ir(`tema=${tema.id}&caso=${c.id}`)}>
                  <span className={styles.texto}><b>{c.titulo}</b></span>
                  <ChevronRight size={20} aria-hidden="true" />
                </button>
              ))}
            </div>
          </>
        )}

        {passo === 3 && tema && caso && (
          <>
            <h1 className={styles.titulo}>Tem alguma urgência?</h1>
            <div className={styles.lista}>
              {URGENCIAS.map((u) => (
                <button key={u.id} type="button" className={styles.opcao} onClick={() => ir(`tema=${tema.id}&caso=${caso.id}&urg=${u.id}`)}>
                  <span className={styles.texto}><b>{u.titulo}</b></span>
                  <ChevronRight size={20} aria-hidden="true" />
                </button>
              ))}
            </div>
          </>
        )}

        {passo === 4 && resposta && caso && urgencia && (
          <>
            <h1 className={styles.titulo}>{resposta.titulo}</h1>
            <p className={styles.sub}>{resposta.explicacao}</p>

            <div className={styles.resumo}>
              <div>
                <small>{resposta.sobMedida ? "Valor de referência" : "Preço fixo"}</small>
                <strong>{reais(resposta.precoCents)}</strong>
                <span>
                  {resposta.sobMedida
                    ? "Fechado por escrito antes de começar"
                    : `${reais(Math.round(resposta.precoCents * 0.95))} no Pix, ou cartão em até 3x`}
                </span>
              </div>
              <div>
                <small>Prazo</small>
                <strong className={styles.prazo}><Clock size={18} aria-hidden="true" /> {resposta.prazo}</strong>
                <span>Conta a partir do envio dos documentos</span>
              </div>
            </div>

            <section className={styles.bloco}>
              <h2>O que separar</h2>
              <ul>
                {resposta.documentos.map((d) => (
                  <li key={d}><Check size={18} aria-hidden="true" /> <span>{d}</span></li>
                ))}
              </ul>
              <p>Faltou algum? Pode começar assim mesmo, a gente orienta.</p>
            </section>

            <OQueCobre slug={caso.slug} />

            <section className={styles.bloco}>
              <h2>Antes de contratar, vale saber</h2>
              {resposta.duvidas.map((f) => (
                <details key={f.question}>
                  <summary>{f.question}</summary>
                  <p>{f.answer}</p>
                </details>
              ))}
            </section>

            <div className={styles.acoes}>
              <Link
                className={styles.principal}
                href={resposta.pedido ? "/checkout" : urlAgendar}
                onClick={() => {
                  if (!resposta.pedido) return;
                  // Mesmo formato que a tela de agendamento grava para o pagamento.
                  sessionStorage.setItem("oc_agendamento", JSON.stringify({ ...resposta.pedido, assuntoTitulo: `${caso.titulo}. ${urgencia.nota}`.replace("..", "."), slug: caso.slug, modalidade: "sem_agendamento", dia: null, hora: null }));
                }}
              >
                Contratar e ir para o pagamento <ArrowRight size={18} aria-hidden="true" />
              </Link>
              {resposta.pedido && (
                <Link className={styles.agendar} href={`${urlAgendar}&formato=horario`}>
                  <span className={styles.agendarIcone}><CalendarCheck size={20} aria-hidden="true" /></span>
                  <span className={styles.agendarTexto}>
                    <b>Agendar conversa</b>
                    <small>Serviço + até 30 min ao vivo</small>
                  </span>
                  {resposta.precoAgendadoCents ? <span className={styles.agendarPreco}>{reais(resposta.precoAgendadoCents).replace(",00", "")}</span> : <ChevronRight size={20} aria-hidden="true" />}
                </Link>
              )}
              <DuvidaChamada key={caso.id} contexto={`Caso: ${caso.titulo}. ${urgencia.nota}`} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
