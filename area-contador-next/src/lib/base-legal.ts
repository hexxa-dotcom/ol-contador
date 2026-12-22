// Base de consulta da Clara: as regras que ela pode afirmar, cada uma com a norma e
// a fonte onde foi conferida. O que não está aqui ela não cita. Conferido em 21/12/2026.
// Ao mudar uma regra, atualize o texto, a base e CONFERIDO_EM.
export const CONFERIDO_EM = "2026-12-21";

type Regra = { id: string; termos: string[]; texto: string; base: string; fonte: string; ate?: string; desde?: string };

const REGRAS: Regra[] = [
  {
    id: "obrigatoriedade", termos: ["declarar", "obrigad", "preciso declarar", "isento", "quem declara"],
    texto: "Declaração entregue em 2026 (renda de 2025): obrigatória, entre outros casos, para quem recebeu mais de R$ 35.584,00 tributáveis no ano, mais de R$ 200.000,00 em rendimentos isentos ou só tributados na fonte, teve ganho de capital, ou tinha bens acima de R$ 800.000,00 em 31/12/2025. As regras da declaração de 2027 ainda serão publicadas.",
    base: "Perguntas e Respostas IRPF 2026 da Receita Federal, pergunta 001", fonte: "gov.br/receitafederal",
  },
  {
    id: "multa-atraso", termos: ["atras", "nao declarei", "nao entreguei", "multa", "esqueci de declarar", "anos anteriores"],
    texto: "Declaração de imposto de renda entregue fora do prazo: multa de 1% ao mês sobre o imposto devido, mínimo de R$ 165,74 e máximo de 20%. Sem imposto devido, a multa é de R$ 165,74. Vale por declaração atrasada. Só há multa para quem estava obrigado a declarar.",
    base: "Instrução Normativa RFB nº 2.255/2025", fonte: "gov.br/receitafederal",
  },
  {
    id: "malha", termos: ["malha", "restituicao", "retida", "divergencia", "retific", "declarei errado"],
    texto: "Malha fina é a retenção da declaração por divergência; não gera multa automática. Enquanto a Receita não iniciou procedimento, dá para corrigir com a declaração retificadora, em até 5 anos, pagando o imposto que faltar com os acréscimos de atraso. Depois da intimação não se retifica mais: responde-se à Receita com documentos, e a multa sobre o imposto que faltou pode ser de 75%.",
    base: "art. 138 do Código Tributário Nacional e art. 44 da Lei nº 9.430/1996", fonte: "gov.br/receitafederal",
  },
  {
    id: "intimacao", termos: ["intima", "notifica", "carta", "termo", "auto de infracao", "vence"],
    texto: "Intimação ou notificação da Receita tem prazo de resposta escrito no próprio documento, e ele não para enquanto se procura ajuda. Não informe a quantidade de dias: peça para a pessoa ver a data no documento. Perder o prazo reduz as opções de defesa.",
    base: "Decreto nº 70.235/1972", fonte: "gov.br/receitafederal",
  },
  {
    id: "medicas", termos: ["medic", "dentista", "plano de saude", "despesa", "escola", "faculdade", "deduz", "psicolog"],
    texto: "Despesas médicas são dedutíveis sem limite de valor, desde que da própria pessoa, de dependente ou de alimentando por decisão judicial, e comprovadas com documento que mostre quem prestou, quem pagou e quem foi atendido. Gasto com pessoa que não é dependente na declaração não entra. Educação tem limite de R$ 3.561,50 por pessoa ao ano.",
    base: "art. 8º da Lei nº 9.250/1995", fonte: "Perguntas e Respostas IRPF 2026",
  },
  {
    id: "ganho-capital", termos: ["vendi", "venda", "imovel", "apartamento", "casa", "terreno", "ganho de capital", "gcap", "carro"],
    texto: "Venda de imóvel com lucro: imposto de 15% a 22,5% sobre o ganho, a pagar até o último dia útil do mês seguinte ao do recebimento. Isenções principais: venda do único imóvel por até R$ 440.000,00, sem outra venda em 5 anos; e venda de imóvel residencial com compra de outro residencial no país em até 180 dias (uma vez a cada 5 anos).",
    base: "art. 21 da Lei nº 8.981/1995, art. 23 da Lei nº 9.250/1995 e art. 39 da Lei nº 11.196/2005", fonte: "Perguntas e Respostas IRPF 2026",
  },
  {
    id: "carne-leao", termos: ["autonomo", "aluguel", "alugueis", "exterior", "carne leao", "carne-leao", "pessoa fisica me paga", "freela", "pensao"],
    texto: "Quem recebe de pessoa física (aluguel, trabalho autônomo) ou do exterior calcula o imposto todo mês pelo carnê-leão e paga até o último dia útil do mês seguinte, quando o valor passa da faixa isenta. Autônomo pode abater despesas do livro-caixa.",
    base: "art. 8º da Lei nº 7.713/1988", fonte: "Perguntas e Respostas IRPF 2026",
  },
  {
    id: "doenca", termos: ["doenca", "cancer", "molestia", "aposentad", "laudo", "parkinson", "cardio"],
    texto: "A isenção por doença grave vale para aposentadoria, pensão e reforma, não para salário nem aluguel. Só para as doenças listadas na lei, com laudo pericial de serviço médico oficial. Imposto pago a mais pode ser pedido de volta dos últimos 5 anos.",
    base: "art. 6º, inciso XIV, da Lei nº 7.713/1988", fonte: "Perguntas e Respostas IRPF 2026",
  },
  {
    id: "saida", termos: ["morar fora", "saida definitiva", "sair do brasil", "exterior", "nao residente", "mudei para"],
    texto: "Quem sai do Brasil de vez faz duas coisas: a Comunicação de Saída, até o último dia de fevereiro do ano seguinte, e a Declaração de Saída Definitiva, em regra até o último dia útil de abril do ano seguinte. Sem isso, a Receita continua tratando a pessoa como residente nos primeiros 12 meses.",
    base: "Instrução Normativa SRF nº 208/2002", fonte: "Perguntas e Respostas IRPF 2026",
  },
  {
    id: "espolio", termos: ["faleceu", "falecimento", "inventario", "espolio", "heranca", "morreu", "falecido"],
    texto: "Depois do falecimento, as declarações continuam sendo entregues em nome do espólio até a partilha. No ano seguinte ao da partilha entrega-se a Declaração Final de Espólio, que transfere os bens aos herdeiros.",
    base: "art. 23 da Lei nº 9.532/1997", fonte: "Perguntas e Respostas IRPF 2026, pergunta 107",
  },
  {
    id: "cpf", termos: ["cpf", "suspenso", "pendente", "cancelado", "irregular"],
    texto: "CPF pendente de regularização: falta alguma declaração de imposto de renda dos últimos 5 anos a que a pessoa estava obrigada; resolve entregando. CPF suspenso: em geral, dado cadastral errado ou incompleto; a própria pessoa pode tentar corrigir de graça no site da Receita. CPF cancelado: em geral, duplicidade ou óbito registrado; costuma exigir atendimento da Receita. A situação exata aparece na consulta pública do CPF no site da Receita.",
    base: "orientação oficial da Receita Federal sobre situação cadastral do CPF", fonte: "gov.br/receitafederal",
  },
  {
    id: "mei-perdao", termos: ["mei", "das", "guia", "divida", "parcel", "perdao", "remissao", "atras"], ate: "2026-12-31",
    texto: "PERDÃO DAS DÍVIDAS DO MEI (assunto urgente, avise sempre que a pessoa falar de guia ou dívida de MEI): a parte do INSS das guias DAS vencidas até 13/10/2026, com juros e multa, será cancelada automaticamente a partir de 1º/01/2027, sem pedido, mesmo parcelada ou em dívida ativa. ICMS e ISS continuam devidos. Para entrar, a dívida precisa estar registrada: quem deixou de entregar declaração anual (DASN) ou tem meses não apurados deve resolver até 31/12/2026. As guias que vencem DEPOIS de 13/10/2026, como a deste mês, NÃO entram no perdão e devem ser pagas normalmente. Quem continua MEI precisa pagar em dia as guias de janeiro a junho de 2027, senão a dívida volta. O que já foi pago não é devolvido. Por isso NÃO recomende parcelar nem pagar agora essa parte do INSS; recomende entregar as declarações que faltam e apurar os meses. Quem já entregou todas as declarações e tem os meses apurados não precisa contratar nada para isso: diga com clareza, mas antes pergunte se todos os meses estão apurados. Ao falar do perdão com quem quer parcelar ou pagar, diga também que ICMS e ISS continuam devidos.",
    base: "art. 5º da Lei Complementar nº 238/2026 e Portaria Conjunta RFB/PGFN nº 740/2026", fonte: "gov.br/pgfn e guia do Sebrae",
  },
  {
    id: "mei-perdao-2027", termos: ["mei", "das", "guia", "divida", "parcel", "perdao", "remissao", "atras"], desde: "2027-01-01",
    texto: "PERDÃO DAS DÍVIDAS DO MEI: a parte do INSS das guias DAS vencidas até 13/10/2026 é cancelada automaticamente desde 1º/01/2027, sem pedido. ICMS e ISS continuam devidos. Quem continua MEI precisa pagar em dia as guias de janeiro a junho de 2027, senão a dívida volta. Não recomende parcelar essa parte do INSS. Se a dívida não foi cancelada, pode faltar declaração anual ou apuração, e o contador verifica.",
    base: "art. 5º da Lei Complementar nº 238/2026 e Portaria Conjunta RFB/PGFN nº 740/2026", fonte: "gov.br/pgfn e guia do Sebrae",
  },
  {
    id: "mei-dasn", termos: ["dasn", "declaracao anual", "declaracao do mei", "mei"],
    texto: "A declaração anual do MEI (DASN-SIMEI) é obrigatória até 31 de maio, mesmo sem faturamento. Atrasada: multa de 2% ao mês, limitada a 20% dos tributos declarados, com mínimo de R$ 50,00. Sem ela não se geram as guias daquele ano.",
    base: "art. 38 da Lei Complementar nº 123/2006", fonte: "gov.br/empresas-e-negocios",
  },
  {
    id: "mei-limite", termos: ["limite", "faturamento", "passei", "desenquadr", "microempresa", "crescer", "teto"],
    texto: "Limite do MEI: R$ 81.000,00 em 2026 e R$ 110.000,00 a partir de 2027. Em ano de abertura é proporcional aos meses. Passou até 20% do limite: sai do MEI em janeiro do ano seguinte. Passou mais de 20%: a saída retroage ao início do ano, com imposto a recalcular.",
    base: "art. 18-A da Lei Complementar nº 123/2006 e Lei Complementar nº 238/2026", fonte: "Receita Federal e Comitê Gestor do Simples Nacional",
  },
  {
    id: "inapto", termos: ["inapto", "inapta", "cnpj", "declaracoes da empresa", "empresa parada"],
    texto: "O CNPJ pode ficar inapto quando a empresa passa 90 dias sem entregar uma declaração obrigatória. Inapta, ela não emite nota fiscal e tem dificuldade com banco e crédito. Resolve entregando todas as declarações em falta. Após 180 dias de inaptidão o CNPJ pode ser baixado pela Receita, e as dívidas continuam existindo.",
    base: "art. 81 da Lei nº 9.430/1996, com a redação da Lei nº 14.195/2021", fonte: "gov.br/receitafederal",
  },
  {
    id: "baixa", termos: ["fechar", "baixa", "encerrar", "dar baixa", "cancelar cnpj"],
    texto: "A baixa é aceita MESMO com dívidas ou declarações em falta; nunca diga que é preciso quitar ou entregar tudo antes para poder fechar. As dívidas não somem: SIM, podem ser cobradas do titular, dos sócios e dos administradores depois da baixa. No MEI e no empresário individual a dívida já é da própria pessoa. Se perguntarem se fica no CPF, comece a resposta por 'Sim, pode ser cobrada'.",
    base: "art. 9º, §§ 4º e 5º, da Lei Complementar nº 123/2006", fonte: "gov.br/receitafederal",
  },
  {
    id: "simples", termos: ["exclusao", "simples", "termo de exclusao"],
    texto: "Quem recebe Termo de Exclusão do Simples por dívida tem 90 dias, contados da ciência, para pagar ou parcelar tudo e não ser excluído. A ciência é na primeira leitura ou, sem leitura, no 45º dia. Contestar o termo tem prazo próprio, menor, indicado no documento.",
    base: "art. 31 da Lei Complementar nº 123/2006, alterado pela Lei Complementar nº 216/2025", fonte: "gov.br/receitafederal",
  },
  {
    id: "decore", termos: ["decore", "comprovar renda", "comprovacao de renda", "financiamento", "comprovante de renda"],
    texto: "A DECORE é o documento oficial de comprovação de renda e só pode ser emitida por contador com registro no CRC. Vale 90 dias e exige documentos que provem a renda, enviados ao sistema do Conselho antes da emissão. Sem prova da renda, nenhum contador pode emitir. As regras de documentos mudaram em 2026: NÃO liste quais documentos servem nem sugira montar comprovação; diga que o contador confere quais são aceitos para o tipo de renda da pessoa. A aceitação da DECORE é decisão do banco.",
    base: "Resolução CFC nº 1.777/2025", fonte: "Conselho Federal de Contabilidade",
  },
  {
    id: "certidao", termos: ["certidao", "cnd", "negativa", "licitacao"],
    texto: "A certidão negativa sai quando não há dívida nem declaração em falta. Com dívida parcelada em dia, suspensa ou garantida, sai a certidão positiva com efeitos de negativa, que vale o mesmo.",
    base: "arts. 205 e 206 do Código Tributário Nacional", fonte: "Receita Federal e PGFN",
  },
];

const normalizar = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** As regras ligadas à conversa (até 4), para a Clara responder com base conferida. */
export function regrasDaConversa(texto: string, hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }), max = 4): string {
  const t = ` ${normalizar(texto).replace(/[^a-z0-9-]+/g, " ")} `;
  // Começo de palavra: "das" não casa com "vendas", "atras" casa com "atrasado".
  const pontos = (r: Regra) => r.termos.reduce((n, termo) => n + (t.includes(` ${termo}`) && (termo.length > 3 || t.includes(` ${termo} `)) ? 1 : 0), 0);
  // Guia e dívida só puxam o perdão quando a conversa é de MEI.
  const ehMei = / mei /.test(t) || t.includes(" microempreendedor") || / (meu|meus|o|do|devo|pagar|guia|guias|boleto|parcelar) das /.test(t) || / das (atrasad|vencid|em atraso|normal|deste|desse|do mes)/.test(t);
  return REGRAS.filter((r) => (!r.ate || hoje <= r.ate) && (!r.desde || hoje >= r.desde) && (!r.id.startsWith("mei-perdao") || ehMei))
    .map((r) => ({ r, n: pontos(r) + (r.id.startsWith("mei-perdao") ? 3 : 0) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, max)
    .map(({ r }) => `- ${r.texto} Base: ${r.base}.`)
    .join("\n");
}
