"use client";

import { useEffect, useState } from "react";
import { Check, FileCheck2 } from "lucide-react";
import v from "./vendas.module.css";

// Card do topo: mostra como um atendimento anda, passo a passo. São exemplos do
// caminho, não clientes reais, e o card diz isso.
const EXEMPLOS = [
  { caso: "Caí na malha fina", passos: ["Documentos recebidos", "Contador achou a divergência", "Retificadora enviada"] },
  { caso: "CPF pendente na Receita", passos: ["Documentos recebidos", "Contador levantou as pendências", "Declaração entregue"] },
  { caso: "MEI sem declaração", passos: ["Dados recebidos", "Contador viu os anos em falta", "Declarações entregues"] },
];
const FINAL = 3; // o quarto passo é o relatório

export function CasoAndando() {
  const [qual, setQual] = useState(0);
  const [passo, setPasso] = useState(FINAL);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setPasso(0);
    let p = 0;
    const relogio = setInterval(() => {
      if (document.hidden) return;
      p += 1;
      // Fica dois tempos parado no fim, para dar para ler, antes do próximo exemplo.
      if (p > FINAL + 2) {
        p = 0;
        setQual((q) => (q + 1) % EXEMPLOS.length);
      }
      setPasso(Math.min(p, FINAL));
    }, 1500);
    return () => clearInterval(relogio);
  }, []);

  const ex = EXEMPLOS[qual];
  return (
    <div className={v.andando} role="img" aria-label="Exemplo de atendimento: documentos recebidos, contador analisa, serviço feito e relatório assinado.">
      <div className={v.andandoTopo}>
        <div>
          <small>Exemplo de atendimento</small>
          <strong key={ex.caso} className={v.surge}>{ex.caso}</strong>
        </div>
        <span className={`${v.situacao} ${passo === FINAL ? v.situacaoPronta : ""}`}>{passo === FINAL ? "Pronto" : "Em andamento"}</span>
      </div>
      <div className={v.barra}><i style={{ transform: `scaleX(${(passo + 1) / (FINAL + 1)})` }} /></div>
      <ol className={v.linha}>
        {ex.passos.map((t, i) => (
          <li key={i} className={passo >= i ? v.feito : ""}><i><Check size={13} strokeWidth={3.2} /></i>{t}</li>
        ))}
      </ol>
      <div className={`${v.entrega} ${passo === FINAL ? v.entregue : ""}`}>
        <span><FileCheck2 size={20} /></span>
        <div><b>Relatório assinado</b><small>pelo contador, com CRC</small></div>
      </div>
    </div>
  );
}
