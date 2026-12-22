"use client";

import { TEMAS, URGENCIAS } from "../descubra/roteiro";
import { OQueCobre } from "@/components/o-que-cobre";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarCheck, Check, ShieldCheck } from "lucide-react";
import { CONVERSA_ID, CONVERSA_NOME, FERIADOS, HORARIOS_CONVERSA } from "@/lib/conversa";
import { DuvidaChamada } from "@/components/duvida-chamada";
import styles from "./agendar.module.css";
import { TopoEscuro, visual as vis } from "../blocos";
import f from "../funil.module.css";
import { Button } from "@/components/ui/primitives";
import { SiteHeader, SiteFooter, useFunilSessao, registrarEventoFunil } from "@/components/site-shell";
import { AbrirChat } from "@/components/chat-site";

type ServicoOpcao = { id: string; name: string; description: string | null; price_cents: number; price_agendado_cents: number | null; itens: { id: string; titulo: string; resumo: string }[] };
type Opcoes = { servicos: ServicoOpcao[]; horarios: string[]; ocupados: Record<string, string[]>; diasBloqueados: string[] };

const APELIDOS: Record<string, string[]> = {
  pf: ["pf", "malha-fina"],
  "pessoa-fisica": ["pf", "malha-fina"],
  pessoa_fisica: ["pf", "malha-fina"],
  "malha-fina": ["pf", "malha-fina"],
  "ganho-de-capital": ["pf", "gcap"],
  gcap: ["pf", "gcap"],
  pj: ["pj-atendimento"],
  mei: ["pj-atendimento"],
  "pessoa-juridica": ["pj-atendimento"],
  pessoa_juridica: ["pj-atendimento"],
  empresa: ["pj-atendimento"],
  consulta: ["consulta"],
  sob: ["consulta"],
  "sob-demanda": ["consulta"],
  sob_demanda: ["consulta"],
  "sob-medida": ["consulta"],
  sob_medida: ["consulta"],
};

const CHAVE = "oc_agendamento";
const CHAVE_CREDITO = "oc_credito_codigo";

function iso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

type DiaAgenda = { iso: string; numero: number; mes: string; livre: boolean };

const paraData = (isoDate: string) => {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y, m - 1, d);
};

const nomeDoMes = (d: Date) => d.toLocaleDateString("pt-BR", { month: "long" }).replace(/^./, (c) => c.toUpperCase());

// Calendário curto, de segunda a sexta, começando na semana do próximo dia que
// ainda pode ser marcado. Duas semanas; abre uma terceira se a primeira já
// estiver quase no fim.
function montarCalendario(diasBloqueados: string[], ocupados: Record<string, string[]>, horarios: string[]): DiaAgenda[] {
  const amanha = new Date();
  amanha.setHours(0, 0, 0, 0);
  amanha.setDate(amanha.getDate() + 1);
  while (amanha.getDay() === 0 || amanha.getDay() === 6) amanha.setDate(amanha.getDate() + 1);
  const d = new Date(amanha);
  d.setDate(d.getDate() - (d.getDay() - 1));
  const semanas = 6 - amanha.getDay() < 3 ? 3 : 2;
  const out: DiaAgenda[] = [];
  for (let n = 0; n < semanas * 7; n++) {
    if (d.getDay() !== 0 && d.getDay() !== 6) {
      const dia = iso(d);
      const lotado = horarios.length > 0 && horarios.every((h) => ocupados[dia]?.includes(h));
      out.push({ iso: dia, numero: d.getDate(), mes: nomeDoMes(d), livre: d >= amanha && !diasBloqueados.includes(dia) && !FERIADOS.has(dia.slice(5)) && !lotado });
    }
    d.setDate(d.getDate() + 1);
  }
  return out;
}

function porExtenso(isoDate: string): string {
  return paraData(isoDate).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
}

function money(cents: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}

// Atendimento com horário reserva uma conversa ao vivo com o contador —
// custa mais que o Express quando o serviço tem price_agendado_cents
// cadastrado. Serviços sem essa coluna preenchida cobram o mesmo valor nos
// dois formatos (fallback pro price_cents).
function precoPorModalidade(servico: ServicoOpcao, modalidade: "sem_agendamento" | "agendado"): number {
  return modalidade === "agendado" ? servico.price_agendado_cents ?? servico.price_cents : servico.price_cents;
}

// `conversa`: a pessoa marca só os 30 minutos com o contador, sem contratar serviço.
export function AgendarClient({ conversa = false }: { conversa?: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessaoRef = useFunilSessao();

  const [opcoes, setOpcoes] = useState<Opcoes | null>(null);
  const [erroCarregar, setErroCarregar] = useState("");
  const [servicoId, setServicoId] = useState<string | null>(null);
  const [semPlano, setSemPlano] = useState<"nenhum" | "indisponivel" | null>(null);
  const [modalidade, setModalidade] = useState<"sem_agendamento" | "agendado">(conversa ? "agendado" : "sem_agendamento");
  const [relato, setRelato] = useState("");
  const [assuntoItemId, setAssuntoItemId] = useState<string | null>(null);
  const [trocandoServico, setTrocandoServico] = useState(false);
  const [trocandoAssunto, setTrocandoAssunto] = useState(false);
  const [dia, setDia] = useState<string | null>(null);
  const [hora, setHora] = useState<string | null>(null);
  const [alerta, setAlerta] = useState("");

  useEffect(() => {
    void registrarEventoFunil(sessaoRef, "agendamento_iniciado", { origem: "agendamento" });
    const cod = searchParams.get("credito");
    if (cod) sessionStorage.setItem(CHAVE_CREDITO, cod.toUpperCase());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetch(`/api/agendamento-opcoes${searchParams.get("caso") ? `?caso=${encodeURIComponent(searchParams.get("caso") || "")}` : ""}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data: Opcoes) => setOpcoes(conversa ? data : { ...data, servicos: data.servicos.filter((s) => s.id !== CONVERSA_ID) }))
      .catch(() => setErroCarregar("Não consegui carregar as opções agora. Recarregue a página em instantes."));
  }, []);

  useEffect(() => {
    if (!opcoes) return;
    const bruto = (searchParams.get("plano") || searchParams.get("servico") || (conversa ? CONVERSA_ID : "")).toLowerCase();
    let alvo: string | null = null;
    let motivo: "nenhum" | "indisponivel" | null = null;
    if (bruto) {
      const candidatos = APELIDOS[bruto] || [bruto];
      alvo = candidatos.find((id) => opcoes.servicos.some((s) => s.id === id)) || null;
      if (!alvo) motivo = "indisponivel";
    } else {
      try {
        const salvo = JSON.parse(sessionStorage.getItem(CHAVE) || "null");
        if (salvo && opcoes.servicos.some((s) => s.id === salvo.servicoId)) alvo = salvo.servicoId;
        else motivo = "nenhum";
      } catch {
        motivo = "nenhum";
      }
    }
    if (!alvo) {
      setSemPlano(motivo || "nenhum");
      return;
    }
    setServicoId(alvo);
    // Quem vem do atendimento guiado (/descubra) já chega com o assunto marcado.
    const pedido = searchParams.get("assunto");
    const assuntoDaUrl = opcoes.servicos.find((s) => s.id === alvo)?.itens.some((i) => i.id === pedido) ? pedido : null;
    if (assuntoDaUrl) {
      setAssuntoItemId(assuntoDaUrl);
      // As respostas do quiz já entram no relato, e seguem junto no pedido.
      const escolhido = TEMAS.flatMap((t) => t.casos).find((c) => c.slug === searchParams.get("caso"));
      const urgencia = URGENCIAS.find((u) => u.id === searchParams.get("urg"));
      setRelato([escolhido?.titulo, urgencia?.nota].filter(Boolean).join(". ").replace("..", "."));
    }
    try {
      const salvo = JSON.parse(sessionStorage.getItem(CHAVE) || "null");
      if (salvo && salvo.servicoId === alvo) {
        setDia(salvo.dia || null);
        setHora(salvo.hora || null);
        if (!conversa) setModalidade("sem_agendamento");
        if (!assuntoDaUrl) {
          if (salvo.assuntoTitulo) setRelato(salvo.assuntoTitulo);
          if (salvo.assuntoId) setAssuntoItemId(salvo.assuntoId);
        }
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opcoes]);

  const servico = useMemo(() => opcoes?.servicos.find((s) => s.id === servicoId) || null, [opcoes, servicoId]);
  const horarios = useMemo(() => (conversa ? HORARIOS_CONVERSA : opcoes?.horarios || []), [opcoes, conversa]);
  const calendario = useMemo(() => montarCalendario(opcoes?.diasBloqueados || [], opcoes?.ocupados || {}, horarios), [opcoes, horarios]);
  const diaAtual = calendario.find((d) => d.livre && d.iso === dia)?.iso || calendario.find((d) => d.livre)?.iso || null;
  const ocupadosNoDia = new Set((diaAtual && opcoes?.ocupados[diaAtual]) || []);
  const horaAtual = hora && horarios.includes(hora) && !ocupadosNoDia.has(hora) ? hora : null;
  const meses = [...new Set(calendario.filter((d) => d.livre).map((d) => d.mes))];
  const turnos = [
    { nome: "Manhã", lista: horarios.filter((h) => h < "12:00") },
    { nome: "Tarde", lista: horarios.filter((h) => h >= "12:00") },
  ].filter((t) => t.lista.length);

  const assuntoSelecionado = servico?.itens.find((item) => item.id === assuntoItemId) || null;

  function trocarServico(novoId: string) {
    setServicoId(novoId);
    setAssuntoItemId(null);
    setTrocandoServico(false);
    setTrocandoAssunto(false);
  }

  function continuar() {
    setAlerta("");
    if (!servico) return;
    if (conversa) {
      if (!diaAtual || !horaAtual) return setAlerta("Falta escolher o horário da conversa.");
      if (!assuntoItemId) return setAlerta("Escolha o assunto da conversa.");
      const tema = TEMAS.find((t) => t.id === assuntoItemId)?.titulo;
      sessionStorage.setItem(CHAVE, JSON.stringify({ servicoId: CONVERSA_ID, servicoNome: CONVERSA_NOME, precoCents: servico.price_cents, assuntoId: null, assuntoTitulo: [tema, relato.trim()].filter(Boolean).join(" — "), modalidade: "agendado", dia: diaAtual, hora: horaAtual }));
      router.push("/checkout");
      return;
    }
    if (!assuntoItemId) {
      setAlerta("Escolha na lista sobre o que é o seu caso.");
      return;
    }
    if (modalidade === "agendado" && (!diaAtual || !horaAtual)) {
      setAlerta("Falta escolher o horário da conversa.");
      return;
    }

    const tituloCombinado = [assuntoSelecionado?.titulo, relato.trim()].filter(Boolean).join(" — ");

    sessionStorage.setItem(
      CHAVE,
      JSON.stringify({
        servicoId: servico.id,
        slug: searchParams.get("caso") || undefined,
        servicoNome: servico.name,
        precoCents: precoPorModalidade(servico, modalidade),
        assuntoId: assuntoItemId,
        assuntoTitulo: tituloCombinado,
        modalidade,
        dia: modalidade === "agendado" ? diaAtual : null,
        hora: modalidade === "agendado" ? horaAtual : null,
      })
    );
    router.push("/checkout");
  }

  return (
    <>
      <SiteHeader />
      <div className={`${vis.pagina} ${f.pagina}`}>
      <TopoEscuro
        selo={conversa ? "Videochamada com o contador" : "Passo 1 de 2 · Atendimento"}
        titulo={conversa ? <>Escolha o <em>dia e a hora</em></> : <>Seu <em>atendimento</em></>}
        sub={conversa ? "30 minutos por vídeo para tirar as suas dúvidas e sair com os próximos passos por escrito. O atendimento por chat continua grátis." : servico ? "A conversa para entender o seu caso é grátis. O pagamento só confirma o início do serviço." : undefined}
      />
      <main className="public-shell">
        {erroCarregar ? (
          <p className="public-alerta on">{erroCarregar}</p>
        ) : semPlano ? (
          <section className="public-bloco">
            <h2>{conversa ? "A agenda está fechada no momento" : semPlano === "indisponivel" ? "Esse plano ainda não pode ser contratado por aqui" : "Escolha um plano para continuar"}</h2>
            <p className="public-ajuda">{semPlano === "indisponivel" ? <>Veja os outros planos disponíveis ou <AbrirChat contexto="Quer contratar um plano indisponível no site." equipe>fale com a equipe</AbrirChat>.</> : "Veja os planos e valores e escolha o que combina com o seu caso."}</p>
            <Button onClick={() => router.push("/precos#planos")}>Ver planos e preços</Button>
          </section>
        ) : !servico ? (
          <p className="public-ajuda">Carregando…</p>
        ) : (
          <>
            <section className={styles.cartao}>
              <div className={styles.plano}>
                <div>
                  <small>{conversa ? "Você está marcando" : "Plano escolhido"}</small>
                  <strong>{conversa ? "Videochamada de 30 minutos" : servico.name}</strong>
                </div>
                {!conversa && <button type="button" className={styles.trocar} aria-expanded={trocandoServico} onClick={() => setTrocandoServico((v) => !v)}>
                  {trocandoServico ? "Fechar" : "Trocar"}
                </button>}
              </div>
              {trocandoServico && (
                <div className="public-servico-troca-lista">
                  {(opcoes?.servicos || []).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`public-servico-troca-item ${s.id === servico.id ? "selecionado" : ""}`}
                      onClick={() => trocarServico(s.id)}
                    >
                      <span>{s.name}</span>
                      <small>{money(precoPorModalidade(s, modalidade))}</small>
                    </button>
                  ))}
                  <a className="public-servico-troca-outro" href="/precos#planos">
                    Não encontrei o meu caso: ver todos os planos
                  </a>
                </div>
              )}
              <div className={styles.escolhido}>
                <Check size={17} aria-hidden="true" />
                {conversa ? <span>Valor: <b>{money(servico.price_cents)}</b>, só da conversa. O serviço não está incluído: se decidir contratar depois, ele é cobrado à parte.</span> : <span>Valor: <b>{money(precoPorModalidade(servico, modalidade))}</b> · pagamento único</span>}
              </div>
            </section>

            {modalidade === "agendado" && (
              <section className={styles.cartao} aria-labelledby="titulo-agenda">
                <div className={styles.mes}>
                  <h2 id="titulo-agenda">{meses.join(" e ") || "Agenda"}</h2>
                  <small>Dias úteis</small>
                </div>
                <div className={styles.semana} aria-hidden="true">
                  {["seg", "ter", "qua", "qui", "sex"].map((n) => <span key={n}>{n}</span>)}
                </div>
                <div className={styles.dias}>
                  {calendario.map((d) => (
                    <button
                      key={d.iso}
                      type="button"
                      className={styles.dia}
                      disabled={!d.livre}
                      aria-pressed={d.iso === diaAtual}
                      aria-label={porExtenso(d.iso)}
                      onClick={() => {
                        setDia(d.iso);
                        setHora(null);
                      }}
                    >
                      {d.numero}
                    </button>
                  ))}
                </div>
                {!diaAtual || horarios.length === 0 ? (
                  <p className={styles.vazio}>
                    Sem horários livres agora. <AbrirChat contexto="Não encontrou horário livre na agenda." equipe>Fale com a equipe</AbrirChat>.
                  </p>
                ) : (
                  turnos.map((t) => (
                    <div key={t.nome} className={styles.turno}>
                      <h3>{t.nome}</h3>
                      <div className={styles.horas}>
                        {t.lista.map((h) => (
                          <button key={h} type="button" className={styles.hora} disabled={ocupadosNoDia.has(h)} aria-pressed={h === horaAtual} onClick={() => {
                            setHora(h);
                            setAlerta("");
                          }}>
                            {h}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))
                )}
                {diaAtual && horaAtual && (
                  <p className={styles.escolhido} role="status">
                    <CalendarCheck size={20} aria-hidden="true" />
                    <span>{porExtenso(diaAtual)}, às <b>{horaAtual}</b></span>
                  </p>
                )}
              </section>
            )}

            <section className={styles.cartao}>
              <h2>Sobre o seu caso</h2>
              {assuntoSelecionado && !trocandoAssunto ? (
                <div className={styles.assunto}>
                  <Check size={18} aria-hidden="true" />
                  <span>{assuntoSelecionado.titulo}</span>
                  <button type="button" className={styles.trocar} onClick={() => setTrocandoAssunto(true)}>Alterar</button>
                </div>
              ) : (
                <div className="public-field">
                  <label htmlFor="assunto-select">Do que se trata?</label>
                  <select
                    id="assunto-select"
                    className={`public-select ${styles.campo}`}
                    value={assuntoItemId || ""}
                    onChange={(e) => {
                      setAssuntoItemId(e.target.value || null);
                      setTrocandoAssunto(false);
                      setAlerta("");
                    }}
                  >
                    <option value="" disabled>Selecione uma opção</option>
                    {(conversa ? TEMAS : servico.itens).map((item) => (
                      <option key={item.id} value={item.id}>{item.titulo}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="public-field">
                <label htmlFor="relato-previa">Quer contar mais alguma coisa? (opcional)</label>
                <textarea
                  id="relato-previa"
                  className={styles.campo}
                  rows={3}
                  value={relato}
                  onChange={(e) => setRelato(e.target.value)}
                  placeholder="Ex.: recebi uma carta da Receita sobre o imposto de renda de 2023."
                />
              </div>
              <p className={styles.sigilo}>
                <ShieldCheck size={16} aria-hidden="true" />
                <span>Suas informações são protegidas por sigilo profissional.</span>
              </p>
            </section>

            <ul className={styles.depois} aria-label="O que acontece depois">
              {(
                conversa ? ["Você paga e o horário fica reservado", "Recebe o link e fala com o contador por vídeo no dia marcado", "Recebe os próximos passos por escrito"] : ["Você paga e recebe o acesso à sua área", "Envia o caso e os documentos, e o prazo começa a contar", "Acompanha pela área do cliente e recebe o aviso por e-mail"]
              ).map((texto) => (
                <li key={texto}><Check size={17} aria-hidden="true" /> {texto}</li>
              ))}
            </ul>

            {!conversa && <OQueCobre slug={searchParams.get("caso")} assuntoId={assuntoItemId} recolhido />}

            {alerta && <p className="public-alerta on" role="alert">{alerta}</p>}

            <Button className={`public-btn-full ${styles.continuar}`} onClick={continuar}>
              Continuar para seus dados · {money(conversa ? servico.price_cents : precoPorModalidade(servico, modalidade))}
            </Button>
            <p className="public-note">Nada é cobrado nesta etapa. Você revisa tudo antes de pagar.</p>
            <div className={styles.duvida}>
              <DuvidaChamada contexto="Estava na tela de agendamento." />
            </div>
          </>
        )}
      </main>
      </div>
      <SiteFooter enxuto />
    </>
  );
}
