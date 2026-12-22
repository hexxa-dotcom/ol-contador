import Link from "next/link";
import { ArrowDown, Check, FileText, ShieldCheck } from "lucide-react";
import v from "./vendas.module.css";

// O que costuma acontecer com quem deixa para depois. Só regra conhecida, sem susto:
// multa por atraso do IRPF (mín. R$ 165,74, até 20%), multa de ofício de 75%,
// DASN (mín. R$ 50), carência do INSS do MEI e efeitos do CNPJ inapto.
const DEPOIS = [
  { cor: "ir", titulo: "Malha fina", hoje: "Dá para corrigir a declaração antes de a Receita cobrar.", depois: "Se ela notificar primeiro, a multa pode ser de 75% do imposto que faltou." },
  { cor: "cpf", titulo: "Declaração atrasada", hoje: "Você entrega e paga a multa mínima, de R$ 165,74, ou até 20% do imposto.", depois: "O CPF fica pendente, o que pode travar conta, crédito e passaporte." },
  // LC 238/2026, art. 5º: rever este card em 01/01/2027.
  { cor: "mei", titulo: "Dívida do MEI", hoje: "O INSS das guias vencidas até 13/10/2026 será perdoado em 2027, por lei.", depois: "Sem as declarações entregues até 31/12/2026, meses podem ficar fora do perdão." },
  { cor: "empresa", titulo: "CNPJ inapto", hoje: "Entregando as declarações que faltam, o cadastro volta.", depois: "A empresa não emite nota e pode ter a conta no banco bloqueada." },
];

export function DeixarParaDepois() {
  return (
    <div className={v.depoisGrade}>
      {DEPOIS.map((d) => (
        <article key={d.titulo} className={`${v.depoisCard} ${v[d.cor]} ${v.revela}`}>
          <h3>{d.titulo}</h3>
          <div className={v.agora}><small>Resolvendo agora</small><p>{d.hoje}</p></div>
          <span className={v.seta}><ArrowDown size={15} aria-hidden="true" /></span>
          <div className={v.tarde}><small>Deixando para depois</small><p>{d.depois}</p></div>
        </article>
      ))}
    </div>
  );
}

export function AmostraRelatorio() {
  return (
    <div className={v.folhaArea}>
      <div className={v.folha} role="img" aria-label="Modelo do relatório entregue no fim do atendimento">
        <span className={v.modelo}>Modelo</span>
        <div className={v.folhaTopo}><FileText size={18} /><div><b>Relatório do atendimento</b><small>Malha fina, imposto de renda</small></div></div>
        <dl>
          <div><dt>O que encontramos</dt><dd>Um rendimento informado pela empresa que não estava na declaração.</dd></div>
          <div><dt>O que fizemos</dt><dd>Declaração retificadora enviada, com o recibo em anexo.</dd></div>
          <div><dt>O que fazer agora</dt><dd>Acompanhar o processamento e guardar os comprovantes por 5 anos.</dd></div>
        </dl>
        <div className={v.assinatura}><i>Contador responsável</i><small><ShieldCheck size={14} /> Assinado, com número do CRC</small></div>
      </div>
      <div className={v.folhaTexto}>
        <h3>No fim, tudo por escrito</h3>
        <p>Você não fica só com um &ldquo;está resolvido&rdquo;. Recebe um relatório em PDF, em linguagem simples, para guardar ou mostrar ao banco.</p>
        <ul>
          <li><Check size={15} strokeWidth={3} /> O que estava errado</li>
          <li><Check size={15} strokeWidth={3} /> O que foi feito, com os recibos</li>
          <li><Check size={15} strokeWidth={3} /> O que você precisa fazer depois</li>
        </ul>
        <Link href="/validar-relatorio">Conferir se um relatório é nosso</Link>
      </div>
    </div>
  );
}
