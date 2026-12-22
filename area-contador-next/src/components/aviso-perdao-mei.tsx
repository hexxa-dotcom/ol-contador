import styles from "./aviso-perdao-mei.module.css";

// LC 238/2026, art. 5º, e Portaria Conjunta RFB/PGFN 740/2026 (conferido em 21/12/2026
// na página de perguntas da PGFN). Depois do prazo o texto muda; após junho de 2027 some.
export function AvisoPerdaoMei() {
  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  if (hoje > "2027-06-30") return null;
  const antes = hoje <= "2026-12-31";
  return (
    <aside className={styles.aviso}>
      <strong>{antes ? "Deve guias do MEI? Leia antes de pagar ou parcelar" : "Dívida do MEI: o INSS vencido até 13/10/2026 foi perdoado"}</strong>
      <p>
        A Lei Complementar nº 238/2026 cancela, a partir de 1º de janeiro de 2027, a parte do INSS das guias vencidas até 13/10/2026.
        É automático e não custa nada. ICMS e ISS continuam devidos.
      </p>
      <p>
        {antes
          ? <>Só entra a dívida que já está registrada: <b>quem não entregou as declarações anuais precisa resolver até 31/12/2026.</b> É nisso que a gente ajuda. </>
          : null}
        Quem continua MEI precisa pagar em dia as guias de janeiro a junho de 2027, senão a dívida volta.{" "}
        <a href="https://www.gov.br/pgfn/pt-br/servicos/perguntas-frequentes/perguntas-frequentes-perdao-do-mei" target="_blank" rel="noopener noreferrer">Ver a explicação oficial</a>
      </p>
    </aside>
  );
}
