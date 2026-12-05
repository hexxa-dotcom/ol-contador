// Assuntos de cada plano, curados à mão. Usados no agendamento e no
// atendimento guiado (/descubra).
export type Assunto = { id: string; titulo: string; resumo: string };

export const ITENS_PADRAO: Record<string, Assunto[]> = {
  pf: [
    { id: "cpf-pendente", titulo: "CPF cancelado, pendente de regularização ou suspenso", resumo: "Regularização de cadastro para contas e bancos" },
    { id: "malha-fina", titulo: "Caí na malha fina ou recebi intimação / carta da Receita", resumo: "Notificação, intimação ou pendência no e-CAC" },
    { id: "ir-declaracao", titulo: "Declaração de IR atrasada, omitida ou retificadora", resumo: "Envio de declarações em atraso ou correção de dados" },
    { id: "carne-leao", titulo: "Carnê-Leão e rendimentos de autônomo / exterior", resumo: "Apuração mensal, livro-caixa e emissão de DARF" },
    { id: "parcelamento-pf", titulo: "Parcelamento de dívidas fiscais e CND da Pessoa Física", resumo: "Negociação de débitos na Receita Federal e PGFN" },
    { id: "restituicao-travada", titulo: "Restituição de Imposto de Renda travada ou retida", resumo: "Identificação da pendência e liberação na Receita" },
    { id: "isencao-molestia", titulo: "Isenção de IRPF por moléstia / doença grave", resumo: "Processo de isenção e restituição retroativa" },
    { id: "decore", titulo: "Emissão de DECORE / Comprovação de Renda", resumo: "Documento oficial para bancos e comprovação de rendimentos" },
    { id: "gcap-venda", titulo: "Ganho de Capital (GCAP) — Venda de imóveis e bens", resumo: "Cálculo do imposto, apuração de lucro, isenções e DARF" },
    { id: "outro", titulo: "Outra regularização de Pessoa Física", resumo: "Descreva sua situação com suas palavras" }
  ],
  "pj-atendimento": [
    { id: "parcelamento-pj", titulo: "Parcelamento de guias DAS / dívida ativa do MEI (PGFN)", resumo: "Negociação de débitos do MEI junto à Receita Federal e Procuradoria" },
    { id: "guias-das", titulo: "Guias DAS / impostos do MEI em atraso e recálculo", resumo: "Emissão, recálculo de juros e quitação" },
    { id: "dasn-simei", titulo: "Declaração Anual do MEI (DASN-SIMEI) em atraso", resumo: "Transmissão fora do prazo e regularização de multas" },
    { id: "desenquadramento-mei", titulo: "Desenquadramento de MEI para Microempresa (ME)", resumo: "Excesso de faturamento ou transição de atividade" },
    { id: "cnd-pj", titulo: "Certidão Negativa de Débitos (CND) do MEI", resumo: "Emissão de certidões e regularidade cadastral do MEI" },
    { id: "outro", titulo: "Outra regularização de MEI", resumo: "Descreva sua situação com suas palavras" }
  ],
  consulta: [
    { id: "abertura-empresa", titulo: "Abertura de Empresa / CNPJ completo", resumo: "Contrato social, Junta Comercial, CNPJ e alvarás" },
    { id: "baixa-cnpj", titulo: "Baixa e encerramento definitivo de CNPJ", resumo: "Distrato social e baixa em todos os órgãos" },
    { id: "cnpj-inapto", titulo: "CNPJ inapto, suspenso ou bloqueado no Simples Nacional", resumo: "Levantamento de omissões e reativação do CNPJ" },
    { id: "associacoes", titulo: "Registro de Associação ou Terceiro Setor", resumo: "Estatuto social, cartório e obtenção de CNPJ na Receita Federal" },
    { id: "processos-ecac", titulo: "Abertura de Processos e Dossiês no e-CAC / Receita", resumo: "Requerimentos, impugnações e defesas administrativas" },
    { id: "advogados-apoio", titulo: "Apoio societário e contábil para Advogados", resumo: "Sociedade Unipessoal de Advocacia (OAB), cálculos e rotina fiscal" },
    { id: "alteracao-contratual", titulo: "Alteração Contratual, troca de sócios ou CNAE", resumo: "Aditivo contratual e adequação cadastral" },
    { id: "multiplos-anos", titulo: "Regularização de múltiplos anos fiscais acumulados", resumo: "Levantamento e regularização histórica completa" },
    { id: "defesa-exclusao", titulo: "Defesa de Exclusão do Simples Nacional", resumo: "Impugnação de ato declaratório de exclusão" },
    { id: "planejamento", titulo: "Planejamento tributário e consultoria preventiva", resumo: "Estratégia legal de redução de carga tributária" },
    { id: "outro", titulo: "Outro projeto ou demanda específica", resumo: "Descreva seu caso com suas palavras" }
  ],
  "parcelamento-simples-nacional": [
    { id: "parcelamento-simples", titulo: "Parcelamento de dívidas fiscais / PGFN (qualquer regime)", resumo: "Negociação, consolidação e adesão ao melhor plano de parcelamento" },
    { id: "outro", titulo: "Outra situação de dívida da empresa", resumo: "Descreva sua situação com suas palavras" }
  ],
  "cnd-empresa": [
    { id: "cnd-empresa-travada", titulo: "Certidão Negativa de Débitos (CND) da empresa travada", resumo: "Identificação e remoção da trava fiscal para emissão da certidão" },
    { id: "outro", titulo: "Outra pendência cadastral da empresa", resumo: "Descreva sua situação com suas palavras" }
  ]
};
