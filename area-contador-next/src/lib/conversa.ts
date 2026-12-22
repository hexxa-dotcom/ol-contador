// Conversa ao vivo com o contador: 30 minutos, vendida à parte, sem o serviço e
// sem virar desconto. No banco ela é o plano "conversa" da tabela servicos, que
// guarda o preço cobrado; o valor daqui é o mostrado onde o banco não é lido.
export const CONVERSA_ID = "conversa";
export const CONVERSA_NOME = "Conversa com o contador";
export const CONVERSA_CENTS = 15000;
// Dois horários por dia, para não tomar a agenda do contador.
export const HORARIOS_CONVERSA = ["10:00", "15:00"];
// Feriados nacionais de data fixa (mês-dia); os outros dias o contador bloqueia no painel.
export const FERIADOS = new Set(["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"]);

/** Dia útil, a partir de amanhã (em São Paulo), em um dos horários oferecidos. */
export function horarioDeConversaValido(dia: string, hora: string, bloqueados: string[] = [], agora = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || !HORARIOS_CONVERSA.includes(hora)) return false;
  const d = new Date(`${dia}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== dia) return false;
  const hoje = agora.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const limite = new Date(agora.getTime() + 35 * 86400000).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  return dia > hoje && dia <= limite && d.getUTCDay() !== 0 && d.getUTCDay() !== 6 && !FERIADOS.has(dia.slice(5)) && !bloqueados.includes(dia);
}
