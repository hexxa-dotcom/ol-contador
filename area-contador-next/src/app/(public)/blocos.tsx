import type { ReactNode } from "react";
import Link from "next/link";
import { Search, FileText, ShieldCheck, CreditCard, MessageCircle, FileSignature } from "lucide-react";
import { AbrirChat } from "@/components/chat-site";
import v from "./visual.module.css";

// Peças do estilo visual de 16/12/2026, usadas em todas as páginas do site:
// topo escuro, Clara, garantias, passos e chamada final.

export { v as visual };

export function TopoEscuro({ selo, titulo, sub, children }: { selo?: string; titulo: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className={v.hero}>
      {selo && <span className={v.heroSelo}>{selo}</span>}
      <h1>{titulo}</h1>
      {sub && <p>{sub}</p>}
      {children}
    </header>
  );
}

export function SecaoTopo({ rotulo, titulo, sub }: { rotulo?: string; titulo: ReactNode; sub?: ReactNode }) {
  return (
    <div className={v.secaoTopo}>
      {rotulo && <small>{rotulo}</small>}
      <h2>{titulo}</h2>
      {sub && <p>{sub}</p>}
    </div>
  );
}

export function Passos({ itens }: { itens: [string, string][] }) {
  return (
    <div className={v.passos}>
      {itens.map(([b, s], i) => (
        <div key={b} className={v.passo}><i>{i + 1}</i><div><b>{b}</b> <span>{s}</span></div></div>
      ))}
    </div>
  );
}

export function ClaraBloco({ contexto, pergunta = "Caí na malha fina, e agora?", resposta = "Na maior parte dos casos dá para corrigir a declaração. Você recebeu alguma carta ou aviso da Receita?" }: { contexto: string; pergunta?: string; resposta?: string }) {
  return (
    <section className={v.bloco}>
      <div className={v.claraTopo}>
        <div className={v.avatar}>C</div>
        <div>
          <strong>Não sabe qual é o seu?</strong>
          <span>Pergunte à Clara, a qualquer hora</span>
        </div>
      </div>
      <div className={v.conversa}>
        <div className={`${v.msg} ${v.msgCliente}`}>{pergunta}</div>
        <div className={`${v.msg} ${v.msgEla}`}>{resposta}</div>
      </div>
      <Passos itens={[["Conta o caso", "com as suas palavras"], ["Recebe o valor", "antes de pagar"], ["Decide", "sem compromisso"]]} />
      <AbrirChat className={v.botaoClara} contexto={contexto}>
        <MessageCircle size={20} /> Analisar meu caso grátis
      </AbrirChat>
    </section>
  );
}

export function GarantiasBloco({ comRelatorio = false }: { comRelatorio?: boolean }) {
  return (
    <section className={`${v.bloco} ${v.garantias}`}>
      <h2>Por que é seguro contratar</h2>
      <div className={v.garantia}><span className={v.ic}><Search size={20} /></span><div><b>Análise grátis</b><span>A gente diz se resolve antes de cobrar qualquer coisa.</span></div></div>
      <div className={v.garantia}><span className={v.ic}><FileText size={20} /></span><div><b>Preço fechado antes</b><span>Nada de surpresa no meio do caminho.</span></div></div>
      <div className={v.garantia}><span className={v.ic}><ShieldCheck size={20} /></span><div><b>Não resolveu, devolvemos</b><span>O valor total, sem você precisar pedir. <Link href="/termos#garantia">Ver a garantia</Link></span></div></div>
      {comRelatorio && (
        <div className={v.garantia}><span className={v.ic}><FileSignature size={20} /></span><div><b>Tudo por escrito</b><span>No fim você recebe o relatório assinado pelo contador, com CRC.</span></div></div>
      )}
      <div className={v.garantia}><span className={v.ic}><CreditCard size={20} /></span><div><b>3x sem juros no cartão</b><span>Ou 5% de desconto no Pix.</span></div></div>
    </section>
  );
}

export function ClaraEGarantias({ contexto, comRelatorio }: { contexto: string; comRelatorio?: boolean }) {
  return (
    <>
      <div className={v.duplo}>
        <ClaraBloco contexto={contexto} />
        <GarantiasBloco comRelatorio={comRelatorio} />
      </div>
      <p className={v.crc}>Atendimento feito por contadores com registro ativo no CRC · sigilo fiscal e LGPD</p>
    </>
  );
}

export function ChamadaFinal({ titulo, sub, botao = "Resolver meu caso", href = "/descubra" }: { titulo: string; sub: string; botao?: string; href?: string }) {
  return (
    <section className={v.ctaFinal}>
      <h2>{titulo}</h2>
      <p>{sub}</p>
      <div className={v.heroAcoes}>
        <Link className={v.heroBotao} href={href}>{botao}</Link>
        <AbrirChat className={v.heroBotaoSec} contexto="Chegou ao fim da página e quer conversar.">Falar com a Clara</AbrirChat>
      </div>
    </section>
  );
}
