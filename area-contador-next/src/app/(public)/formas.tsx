"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarClock, Clock, FileCheck2, MessageCircle, MessagesSquare, ShieldCheck, type LucideIcon } from "lucide-react";
import { AbrirChat } from "@/components/chat-site";
import { CONVERSA_CENTS } from "@/lib/conversa";
import v from "./vendas.module.css";

// A pessoa diz como está e o atendimento certo fica em destaque. No computador os
// três ficam lado a lado; no celular aparece um por vez, como nos preços.
const SITUACOES = ["Ainda não sei o que fazer", "Já sei o que preciso", "Prefiro falar com o contador"];

function Linha({ Icone, rotulo, texto }: { Icone: LucideIcon; rotulo: string; texto: string }) {
  return <div className={v.formaLinha}><Icone size={18} aria-hidden="true" /><dt>{rotulo}</dt><dd>{texto}</dd></div>;
}

export function FormasDeAtendimento({ apartirCents }: { apartirCents: number }) {
  const [qual, setQual] = useState(1);
  const reais = (c: number) => (c / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  const classe = (i: number) => `${v.forma} ${qual === i ? v.formaAtiva : ""}`;
  return (
    <div>
      <div className={v.situacoes} role="group" aria-label="Como você está agora?">
        {SITUACOES.map((s, i) => (
          <button key={s} type="button" className={v.filtro} aria-pressed={qual === i} onClick={() => setQual(i)}>{s}</button>
        ))}
      </div>
      <div className={v.formas}>
        <article className={classe(0)}>
          <span className={v.formaIcone}><MessageCircle size={21} /></span>
          <h3>Tirar dúvidas com a Clara</h3>
          <p>Conte o que houve e descubra o que precisa ser feito.</p>
          <div className={v.formaPreco}><strong>Grátis</strong><small>sem compromisso</small></div>
          <dl>
            <Linha Icone={MessagesSquare} rotulo="Como é" texto="No WhatsApp, com a nossa assistente virtual" />
            <Linha Icone={Clock} rotulo="Quando" texto="Na hora, a qualquer hora do dia" />
            <Linha Icone={FileCheck2} rotulo="Você sai com" texto="O caminho, o prazo e o valor do seu caso" />
          </dl>
          <p className={v.formaAviso}>É por aqui que a maioria dos casos deve começar.</p>
          <AbrirChat className={v.formaBotao} contexto="Escolheu tirar uma dúvida na capa.">Perguntar no WhatsApp</AbrirChat>
        </article>
        <article className={classe(1)}>
          <span className={v.formaIcone}><ShieldCheck size={21} /></span>
          <h3>Contratar o serviço</h3>
          <p>Você manda os documentos e o contador resolve.</p>
          <div className={v.formaPreco}><strong>R$ {reais(apartirCents)}</strong><small>a partir de, pagamento único</small></div>
          <dl>
            <Linha Icone={MessagesSquare} rotulo="Como é" texto="Tudo online, sem reunião" />
            <Linha Icone={Clock} rotulo="Quando" texto="CPF e MEI em até 48 horas úteis" />
            <Linha Icone={FileCheck2} rotulo="Você sai com" texto="Serviço feito e relatório assinado" />
          </dl>
          <p className={v.formaAviso}>O valor é fechado antes de você pagar.</p>
          <Link className={v.formaBotao} href="#resolver">Escolher meu caso</Link>
        </article>
        <article className={classe(2)}>
          <span className={v.formaIcone}><CalendarClock size={21} /></span>
          <h3>Conversar com o contador</h3>
          <p>Para quem quer se aprofundar antes de decidir.</p>
          <div className={v.formaPreco}><strong>R$ {reais(CONVERSA_CENTS)}</strong><small>pela conversa de 30 minutos</small></div>
          <dl>
            <Linha Icone={MessagesSquare} rotulo="Como é" texto="Ao vivo, só você e o contador" />
            <Linha Icone={Clock} rotulo="Quando" texto="No dia e na hora que você marcar" />
            <Linha Icone={FileCheck2} rotulo="Você sai com" texto="Dúvidas respondidas e próximos passos por escrito" />
          </dl>
          <p className={v.formaAviso}><b>Não inclui o serviço.</b> Se decidir contratar depois, ele é cobrado à parte.</p>
          <Link className={v.formaBotao} href="/agendar/conversa">Marcar conversa</Link>
        </article>
      </div>
    </div>
  );
}
