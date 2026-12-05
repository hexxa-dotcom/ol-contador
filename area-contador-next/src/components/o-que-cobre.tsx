import { Check, Plus } from "lucide-react";
import { coberturaDe, REGRA_DO_CARDAPIO } from "@/lib/cobertura";

export function OQueCobre({ recolhido, ...ref }: { slug?: string | null; assuntoId?: string | null; recolhido?: boolean }) {
  const c = coberturaDe(ref);
  const lista = (
    <>
      <b>Está no valor</b>
      <p className="public-cobre-item"><Check size={17} aria-hidden="true" /> {c.inclui}</p>
      <b>Cobrado à parte</b>
      <ul>
        {c.aParte.map((item) => (
          <li key={item} className="public-cobre-item"><Plus size={17} aria-hidden="true" /> {item}</li>
        ))}
      </ul>
      <small>{REGRA_DO_CARDAPIO}</small>
    </>
  );
  if (!recolhido) return <div className="public-cobre">{lista}</div>;
  // No pagamento a pessoa já viu a lista: fica o essencial à vista e o resto a um toque.
  return (
    <details className="public-cobre">
      <summary>
        <b>O valor vale para este serviço</b>
        <span>Ver o que está incluído e o que é à parte</span>
      </summary>
      {lista}
    </details>
  );
}
