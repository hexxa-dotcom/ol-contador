import type { TriagemAssunto } from "@/lib/triagemCatalogo";

// Roteiro de cada assunto vendido no site (src/lib/assuntos.ts). Antes, quem
// contratava "CPF pendente" ou "Ganho de capital" caía no portal sem roteiro
// próprio: tinha de escolher o assunto de novo e recebia uma lista curta de
// documentos. Agora cada assunto tem perguntas e a lista COMPLETA.
//
// Convenção: documento com "(se tiver)" ou "(se houver)" no nome é opcional;
// todos os outros são obrigatórios para o atendimento começar.
const CPF_RG = "Documento com foto (RG ou CNH)";

export const CATALOGO_ASSUNTOS_SITE: TriagemAssunto[] = [
  // ---------- Pessoa física ----------
  {
    id: "cpf-pendente",
    titulo: "Regularizar meu CPF",
    resumo: "CPF suspenso, cancelado ou pendente de regularização",
    icone: "id-card",
    perguntas: [
      { id: "situacao", label: "Qual situação aparece no seu CPF?", tipo: "escolha", opcoes: ["Suspenso", "Pendente de regularização", "Cancelado", "Titular falecido", "Não sei"], dica: "Aparece na consulta de CPF do site da Receita" },
      { id: "anos", label: "Deixou de entregar o Imposto de Renda em algum ano?", tipo: "texto", opcional: true, dica: "Ex.: 2023 e 2024. Se não souber, deixe em branco" },
      { id: "endereco_mudou", label: "Mudou de endereço ou de nome desde que tirou o CPF?", tipo: "sim-nao", opcional: true },
    ],
    documentos: [CPF_RG, "Comprovante de residência atual", "Tela da consulta do CPF mostrando a situação (se tiver)", "Informes de rendimentos dos anos sem declaração (se tiver)"],
    requerGovBr: true,
  },
  {
    id: "malha-fina",
    titulo: "Caí na malha fina ou recebi carta da Receita",
    resumo: "Notificação, intimação ou pendência no e-CAC",
    icone: "triangle-alert",
    perguntas: [
      { id: "ano", label: "De qual ano é a declaração?", tipo: "texto", dica: "Costuma estar no topo da carta. Ex.: 2024" },
      { id: "motivo", label: "A carta diz o motivo?", tipo: "escolha", opcoes: ["Rendimentos que não declarei", "Despesas médicas", "Dependentes", "Aluguéis", "Não diz / não entendi"] },
      { id: "prazo", label: "A carta dá algum prazo?", tipo: "data", opcional: true },
    ],
    documentos: [CPF_RG, "Notificação ou carta da Receita", "Declaração do ano citado com o recibo de entrega", "Comprovantes do que foi questionado: recibos médicos, informes, contratos"],
    requerGovBr: true,
  },
  {
    id: "ir-declaracao",
    titulo: "Declaração de IR atrasada ou com erro",
    resumo: "Entregar em atraso ou corrigir uma declaração",
    icone: "file-warning",
    perguntas: [
      { id: "situacao", label: "Qual é o caso?", tipo: "escolha", opcoes: ["Nunca declarei", "Atrasei a entrega", "Declarei com erro e quero corrigir", "Não sei se preciso declarar"] },
      { id: "anos", label: "De quais anos?", tipo: "texto", dica: "Ex.: 2023 e 2024" },
      { id: "dependentes", label: "Tem dependentes para incluir?", tipo: "sim-nao", opcional: true },
    ],
    documentos: [CPF_RG, "Informes de rendimentos de cada ano (empresa, INSS, bancos e corretoras)", "Última declaração entregue com o recibo (se tiver)", "Comprovantes de despesas médicas e de educação (se tiver)", "Documentos de bens comprados ou vendidos no período (se tiver)"],
    requerGovBr: true,
  },
  {
    id: "carne-leao",
    titulo: "Carnê-leão: autônomo ou renda do exterior",
    resumo: "Cálculo mensal do imposto e livro-caixa",
    icone: "user-clock",
    perguntas: [
      { id: "atividade", label: "Do que você trabalha?", tipo: "texto", dica: "Ex.: dentista com consultório próprio" },
      { id: "meses", label: "Quais meses precisam ser calculados?", tipo: "texto", dica: "Ex.: janeiro a junho de 2026" },
      { id: "exterior", label: "Recebe dinheiro do exterior?", tipo: "sim-nao" },
    ],
    documentos: [CPF_RG, "Recibos ou planilha do que recebeu de pessoas físicas, mês a mês, com o CPF de quem pagou", "Comprovantes das despesas do trabalho (aluguel, materiais, funcionários)", "Comprovantes de câmbio ou remessas do exterior (se houver)"],
    requerGovBr: true,
  },
  {
    id: "parcelamento-pf",
    titulo: "Parcelar dívidas ou tirar CND do CPF",
    resumo: "Negociar débitos na Receita e na PGFN",
    icone: "receipt",
    perguntas: [
      { id: "objetivo", label: "O que você precisa?", tipo: "escolha", opcoes: ["Parcelar dívidas", "Tirar certidão negativa (CND)", "As duas coisas", "Não sei"] },
      { id: "valor", label: "Sabe o valor aproximado da dívida?", tipo: "texto", opcional: true },
      { id: "urgencia", label: "Precisa da certidão para alguma data?", tipo: "data", opcional: true },
    ],
    documentos: [CPF_RG, "Cartas, notificações ou guias de cobrança recebidas (se tiver)"],
    requerGovBr: true,
  },
  {
    id: "restituicao-travada",
    titulo: "Restituição do IR travada",
    resumo: "Descobrir a pendência e liberar o valor",
    icone: "wallet",
    perguntas: [
      { id: "ano", label: "De qual ano é a restituição?", tipo: "texto", dica: "Ex.: 2025" },
      { id: "status", label: "O que aparece na consulta da restituição?", tipo: "escolha", opcoes: ["Em fila", "Em processamento", "Com pendências", "Retida em malha", "Não sei"] },
    ],
    documentos: [CPF_RG, "Declaração do ano com o recibo de entrega", "Informes de rendimentos usados na declaração"],
    requerGovBr: true,
  },
  {
    id: "isencao-molestia",
    titulo: "Isenção de IR por doença grave",
    resumo: "Pedido de isenção e restituição dos últimos 5 anos",
    icone: "heart-pulse",
    perguntas: [
      { id: "doenca", label: "Qual é a doença?", tipo: "texto", dica: "Como está no laudo" },
      { id: "desde", label: "Desde quando tem o diagnóstico?", tipo: "data" },
      { id: "fonte", label: "De onde vem a aposentadoria ou pensão?", tipo: "escolha", opcoes: ["INSS", "Órgão público", "Previdência privada", "Outro"] },
    ],
    documentos: [CPF_RG, "Laudo médico com CID e data do diagnóstico", "Comprovante da aposentadoria ou pensão", "Declarações de IR dos últimos 5 anos (se tiver)", "Informes de rendimentos da aposentadoria dos últimos 5 anos"],
    requerGovBr: true,
  },
  {
    id: "gcap-venda",
    titulo: "Ganho de capital: venda de imóvel ou bem",
    resumo: "Cálculo do imposto, isenções e DARF",
    icone: "house-check",
    perguntas: [
      { id: "oque", label: "O que você vendeu?", tipo: "escolha", opcoes: ["Imóvel residencial", "Imóvel comercial", "Terreno", "Veículo", "Participação em empresa", "Outro bem"] },
      { id: "quando", label: "Quando foi a venda?", tipo: "data", dica: "O imposto vence no último dia útil do mês seguinte à venda" },
      { id: "valores", label: "Por quanto comprou e por quanto vendeu?", tipo: "texto", dica: "Ex.: comprei por 200 mil em 2010, vendi por 350 mil" },
      { id: "parcelado", label: "Recebeu à vista ou parcelado?", tipo: "escolha", opcoes: ["À vista", "Parcelado", "Parte à vista e parte financiada"] },
      { id: "reinvestiu", label: "Vai comprar outro imóvel residencial em até 180 dias?", tipo: "sim-nao", opcional: true, dica: "Pode dar isenção do imposto" },
      { id: "unico", label: "É o único imóvel que você tem?", tipo: "sim-nao", opcional: true },
    ],
    documentos: [
      CPF_RG,
      "Escritura ou contrato da COMPRA do bem (quando você adquiriu)",
      "Escritura ou contrato da VENDA",
      "Comprovantes dos valores recebidos na venda (extratos ou recibos)",
      "Última declaração de IR em que o bem aparece",
      "Matrícula atualizada do imóvel (se tiver)",
      "Notas e recibos de reformas e construções (se tiver)",
      "Comprovantes de ITBI e corretagem pagos (se tiver)",
      "Contrato do novo imóvel comprado com o dinheiro (se houver)",
    ],
    requerGovBr: true,
  },
  // ---------- MEI ----------
  {
    id: "parcelamento-pj",
    titulo: "Parcelar dívidas do MEI",
    resumo: "DAS e dívida ativa na Receita e na PGFN",
    icone: "receipt",
    perguntas: [
      { id: "cnpj", label: "Qual o CNPJ do MEI?", tipo: "texto" },
      { id: "desde", label: "Desde quando está sem pagar?", tipo: "texto", opcional: true, dica: "Ex.: desde março de 2024" },
    ],
    documentos: [CPF_RG, "Cartão CNPJ ou certificado do MEI", "Cartas ou cobranças da Receita ou PGFN (se tiver)"],
    requerGovBr: true,
  },
  {
    id: "guias-das",
    titulo: "Guias DAS do MEI em atraso",
    resumo: "Emissão e recálculo com juros",
    icone: "store",
    perguntas: [
      { id: "cnpj", label: "Qual o CNPJ do MEI?", tipo: "texto" },
      { id: "meses", label: "Quais meses estão em atraso?", tipo: "texto", opcional: true, dica: "Se não souber, a gente levanta" },
    ],
    documentos: ["Cartão CNPJ ou certificado do MEI"],
  },
  {
    id: "dasn-simei",
    titulo: "Declaração anual do MEI atrasada",
    resumo: "DASN-SIMEI fora do prazo",
    icone: "file-warning",
    perguntas: [
      { id: "cnpj", label: "Qual o CNPJ do MEI?", tipo: "texto" },
      { id: "anos", label: "De quais anos?", tipo: "texto", dica: "Ex.: 2024 e 2025" },
      { id: "faturamento", label: "Quanto faturou em cada ano, mais ou menos?", tipo: "texto", dica: "Ex.: 2024: 60 mil; 2025: 75 mil" },
      { id: "empregado", label: "Teve funcionário nesse período?", tipo: "sim-nao" },
    ],
    documentos: ["Cartão CNPJ ou certificado do MEI", "Relatório das receitas ou notas emitidas em cada ano (se tiver)"],
    requerGovBr: true,
  },
  {
    id: "desenquadramento-mei",
    titulo: "Passar de MEI para microempresa",
    resumo: "Faturamento acima do limite ou nova atividade",
    icone: "trending-up",
    perguntas: [
      { id: "cnpj", label: "Qual o CNPJ do MEI?", tipo: "texto" },
      { id: "motivo", label: "Por que precisa sair do MEI?", tipo: "escolha", opcoes: ["Faturei acima do limite", "Nova atividade não permitida", "Quero ter sócio", "Quero contratar mais funcionários", "Outro"] },
      { id: "faturamento", label: "Quanto faturou no ano?", tipo: "texto" },
    ],
    documentos: [CPF_RG, "Cartão CNPJ ou certificado do MEI", "Notas fiscais emitidas ou relatório de faturamento do ano", "Comprovante de endereço da empresa"],
    requerGovBr: true,
  },
  {
    id: "cnd-pj",
    titulo: "Certidão negativa (CND) do MEI",
    resumo: "Certidões e regularidade do CNPJ",
    icone: "file-check",
    perguntas: [
      { id: "cnpj", label: "Qual o CNPJ do MEI?", tipo: "texto" },
      { id: "para", label: "Para que você precisa da certidão?", tipo: "texto", opcional: true, dica: "Ex.: licitação, financiamento" },
    ],
    documentos: ["Cartão CNPJ ou certificado do MEI", "Inscrição municipal ou estadual (se houver)"],
    requerGovBr: true,
  },
  // ---------- Empresas ----------
  {
    id: "abertura-empresa",
    titulo: "Abrir empresa",
    resumo: "Contrato social, CNPJ e alvarás",
    icone: "building",
    perguntas: [
      { id: "atividade", label: "O que a empresa vai fazer?", tipo: "textao" },
      { id: "socios", label: "Quantos sócios?", tipo: "texto" },
      { id: "cidade", label: "Em qual cidade fica a sede?", tipo: "texto" },
      { id: "nome", label: "Já tem sugestões de nome?", tipo: "texto", opcional: true },
    ],
    documentos: ["Documento com foto de cada sócio (RG ou CNH)", "Comprovante de residência de cada sócio", "IPTU ou contrato de aluguel do endereço da sede"],
    requerGovBr: true,
  },
  {
    id: "baixa-cnpj",
    titulo: "Encerrar empresa (baixa do CNPJ)",
    resumo: "Distrato e baixa em todos os órgãos",
    icone: "archive",
    perguntas: [
      { id: "cnpj", label: "Qual o CNPJ?", tipo: "texto" },
      { id: "dividas", label: "A empresa tem dívidas?", tipo: "escolha", opcoes: ["Sim", "Não", "Não sei"] },
      { id: "funcionarios", label: "Tem funcionários registrados?", tipo: "sim-nao" },
    ],
    documentos: ["Contrato social com a última alteração", "Documento com foto de cada sócio (RG ou CNH)"],
    requerGovBr: true,
  },
  {
    id: "cnpj-inapto",
    titulo: "CNPJ inapto, suspenso ou bloqueado",
    resumo: "Entregar o que falta e reativar",
    icone: "triangle-alert",
    perguntas: [
      { id: "cnpj", label: "Qual o CNPJ?", tipo: "texto" },
      { id: "desde", label: "Desde quando a empresa está parada ou sem entregar declarações?", tipo: "texto", opcional: true },
    ],
    documentos: ["Contrato social com a última alteração", "Documento com foto do sócio administrador (RG ou CNH)", "Notificações da Receita (se tiver)"],
    requerGovBr: true,
  },
  {
    id: "associacoes",
    titulo: "Registrar associação",
    resumo: "Estatuto, cartório e CNPJ",
    icone: "users",
    perguntas: [
      { id: "finalidade", label: "Qual a finalidade da associação?", tipo: "textao" },
      { id: "fundadores", label: "Quantos membros fundadores?", tipo: "texto" },
    ],
    documentos: ["Documento com foto e comprovante de residência dos fundadores", "Ata de fundação (se houver)", "Comprovante do endereço da sede"],
    requerGovBr: true,
  },
  {
    id: "processos-ecac",
    titulo: "Processo ou defesa no e-CAC",
    resumo: "Requerimentos, impugnações e defesas",
    icone: "folder-open",
    perguntas: [
      { id: "tipo", label: "O que precisa ser feito?", tipo: "textao" },
      { id: "prazo", label: "Existe prazo para responder?", tipo: "data", opcional: true },
    ],
    documentos: ["Notificação ou documento que originou o processo", "Comprovantes relacionados: guias pagas, contratos, notas"],
    requerGovBr: true,
  },
  {
    id: "advogados-apoio",
    titulo: "Apoio contábil para advogados",
    resumo: "Sociedade de advocacia, cálculos e perícias",
    icone: "scale",
    perguntas: [
      { id: "demanda", label: "Qual a demanda?", tipo: "textao" },
      { id: "prazo", label: "Tem prazo processual?", tipo: "data", opcional: true },
    ],
    documentos: ["Petição, sentença ou laudo relacionado", "Documentos contábeis da parte envolvida (balanços, extratos, contratos)"],
  },
  {
    id: "alteracao-contratual",
    titulo: "Alterar contrato social",
    resumo: "Sócios, endereço ou atividades",
    icone: "file-pen",
    perguntas: [
      { id: "cnpj", label: "Qual o CNPJ?", tipo: "texto" },
      { id: "mudanca", label: "O que vai mudar?", tipo: "textao", dica: "Ex.: entrada de um sócio e novo endereço" },
    ],
    documentos: ["Contrato social com a última alteração", "Documento com foto e comprovante de residência dos sócios (novos e atuais)", "Comprovante do novo endereço (se mudar)"],
    requerGovBr: true,
  },
  {
    id: "multiplos-anos",
    titulo: "Regularizar vários anos atrasados",
    resumo: "Levantamento e entrega do que falta",
    icone: "calendar-range",
    perguntas: [
      { id: "cnpj", label: "Qual o CNPJ?", tipo: "texto" },
      { id: "anos", label: "Quais anos estão pendentes?", tipo: "texto", opcional: true },
    ],
    documentos: ["Contrato social com a última alteração", "Extratos bancários da empresa do período", "Notas fiscais emitidas e recebidas no período (se tiver)"],
    requerGovBr: true,
  },
  {
    id: "defesa-exclusao",
    titulo: "Defesa contra exclusão do Simples",
    resumo: "Impugnação do termo de exclusão",
    icone: "shield",
    perguntas: [
      { id: "cnpj", label: "Qual o CNPJ?", tipo: "texto" },
      { id: "recebido", label: "Quando recebeu o termo de exclusão?", tipo: "data" },
    ],
    documentos: ["Termo de exclusão ou notificação do e-CAC", "Comprovantes de pagamento dos débitos citados (se tiver)"],
    requerGovBr: true,
  },
  {
    id: "planejamento",
    titulo: "Planejamento tributário",
    resumo: "Pagar menos imposto dentro da lei",
    icone: "chart",
    perguntas: [
      { id: "faturamento", label: "Quanto a empresa fatura por mês, mais ou menos?", tipo: "texto" },
      { id: "regime", label: "Qual o regime de impostos hoje?", tipo: "escolha", opcoes: ["MEI", "Simples Nacional", "Lucro Presumido", "Lucro Real", "Não sei"] },
    ],
    documentos: ["Faturamento dos últimos 12 meses", "Folha de pagamento ou número de funcionários", "Últimas guias de impostos pagas (se tiver)"],
  },
  {
    id: "parcelamento-simples",
    titulo: "Parcelar dívidas da empresa",
    resumo: "Negociação com a Receita e a PGFN",
    icone: "receipt",
    perguntas: [
      { id: "cnpj", label: "Qual o CNPJ?", tipo: "texto" },
      { id: "valor", label: "Sabe o valor aproximado da dívida?", tipo: "texto", opcional: true },
    ],
    documentos: ["Contrato social com a última alteração", "Cobranças ou notificações recebidas (se tiver)"],
    requerGovBr: true,
  },
  {
    id: "cnd-empresa-travada",
    titulo: "Certidão negativa da empresa travada",
    resumo: "Descobrir e resolver o que bloqueia a CND",
    icone: "file-check",
    perguntas: [
      { id: "cnpj", label: "Qual o CNPJ?", tipo: "texto" },
      { id: "para", label: "Para quando precisa da certidão?", tipo: "data", opcional: true },
    ],
    documentos: ["Contrato social com a última alteração", "Relatório de pendências ou mensagem de erro da certidão (se tiver)"],
    requerGovBr: true,
  },
];

export function documentoOpcional(nome: string) {
  return /\((se tiver|se houver|opcional)\)/i.test(nome);
}
