// O que o preço de cada atendimento inclui e o que é cobrado à parte. Mostrado
// antes de pagar, como um cardápio: cada item é um serviço.
export type Cobertura = { inclui: string; aParte: string[] };

const GOVERNO = "Impostos, multas e juros: você paga direto ao governo, pelas guias";
const ANO_EXTRA = "Cada ano de imposto de renda a mais: 20% de desconto (R$ 199,20)";
const ORGAOS = "Taxas de órgãos (Junta, cartório, prefeitura) e certificado digital, se precisar: confirmados por escrito antes de começar";

const POR_SERVICO: Record<string, Cobertura> = {
  "regularizar-cpf-suspenso-pendente": { inclui: "Regularizar o seu CPF: correção do cadastro ou 1 declaração de imposto de renda, conforme a causa", aParte: [ANO_EXTRA, "Parcelamento de dívidas que aparecerem", GOVERNO] },
  "malha-fina-imposto-de-renda": { inclui: "Resolver a malha fina de 1 ano: análise e correção da declaração", aParte: ["Defesa por processo digital no e-CAC, se precisar: R$ 499 no total, já com o abatimento do que você pagou", ANO_EXTRA, "Parcelamento de dívidas que aparecerem", GOVERNO] },
  "declaracao-irpf-atrasada-anos-anteriores": { inclui: "1 declaração de imposto de renda (1 ano)", aParte: [ANO_EXTRA, "Parcelamento de dívidas que aparecerem", GOVERNO] },
  "decore-contador-declaracao-renda": { inclui: "1 DECORE, com análise dos comprovantes", aParte: ["Nova DECORE para outro período ou finalidade", "Carnê-Leão ou declaração em atraso necessários para comprovar a renda"] },
  "ganho-de-capital-gcap-imoveis": { inclui: "Apuração da venda de 1 bem, com a guia do imposto", aParte: ["Venda de outros bens", "Declaração anual de imposto de renda", GOVERNO] },
  "carne-leao-autonomos-exterior": { inclui: "Apuração do Carnê-Leão de 1 mês, com a guia", aParte: ["Cada mês a mais no mesmo pedido: R$ 99", "Declaração anual de imposto de renda", GOVERNO] },
  "cnd-pessoa-fisica-receita-federal": { inclui: "Identificar e tratar 1 pendência que trava a certidão, e emitir a certidão", aParte: ["Outras pendências", "Declarações de imposto de renda em atraso", GOVERNO] },
  "declaracao-saida-definitiva-pais": { inclui: "Comunicação e Declaração de Saída Definitiva", aParte: ["Declarações de anos anteriores em atraso", GOVERNO] },
  "isencao-irpf-molestia-grave": { inclui: "Pedido de isenção e retificação das declarações dos últimos 5 anos", aParte: ["Laudos e exames médicos", "Outras pendências no seu CPF"] },
  "irpf-espolio-inventario-falecido": { inclui: "1 declaração de espólio (inicial, intermediária ou final)", aParte: ["Cada declaração ou ano a mais", "Custos do inventário e de cartório", GOVERNO] },
  "regularizacao-mei-das-atrasado": { inclui: "Levantamento das guias DAS vencidas e 1 parcelamento, com a primeira parcela emitida", aParte: ["As guias e parcelas do DAS", "Declaração anual (DASN) em atraso", "Dívida já inscrita na PGFN"] },
  "declaracao-anual-dasn-simei-atrasada": { inclui: "1 declaração anual do MEI (1 ano)", aParte: ["Cada ano a mais: R$ 199,20", "A multa por atraso", "Guias DAS vencidas"] },
  "parcelamento-divida-ativa-mei-pgfn": { inclui: "Negociação da dívida do MEI na PGFN, com a primeira guia", aParte: ["A entrada e as parcelas da dívida", "Declarações em atraso", "Débitos fora da PGFN"] },
  "desenquadramento-mei-para-microempresa": { inclui: "Desenquadramento do MEI para microempresa", aParte: ["Impostos complementares", "Contabilidade mensal da microempresa", ORGAOS] },
  "baixa-cancelamento-cnpj-mei": { inclui: "Baixa do MEI e a declaração de encerramento", aParte: ["Declarações de anos anteriores em atraso", "Guias DAS vencidas e parcelamento"] },
  "certidoes-negativas-cnd-mei": { inclui: "Emissão das certidões do MEI e relatório", aParte: ["Resolver pendências que impeçam a certidão", GOVERNO] },
  "abertura-de-empresa-cnpj": { inclui: "Abertura de 1 empresa no Simples Nacional, até o CNPJ ativo", aParte: ["Contabilidade mensal", ORGAOS] },
  "regularizacao-cnpj-inapto-omissao": { inclui: "Entrega das declarações em falta e reativação de 1 CNPJ", aParte: ["Parcelamento de dívidas", GOVERNO, ORGAOS] },
  "baixa-encerramento-cnpj-com-dividas": { inclui: "Encerramento de 1 empresa sem filial, com a taxa da Junta Comercial", aParte: ["Empresa com filial: a partir de R$ 999 no total", "Pagamento ou parcelamento das dívidas", "Declarações em atraso", "Cartório, prefeitura e certificado digital, se precisar: confirmados por escrito antes de começar"] },
  "alteracao-contratual-socios-cnae": { inclui: "1 alteração contratual registrada", aParte: ["Novas alterações depois do registro", ORGAOS] },
  "parcelamento-dividas-fiscais-empresas": { inclui: "1 pedido de parcelamento, com a primeira guia", aParte: ["A entrada e as parcelas", "Declarações em atraso", "Outros parcelamentos em outros órgãos"] },
  "emissao-cnd-conjunta-empresa-rfb-pgfn": { inclui: "Destravar e emitir a certidão federal de 1 empresa", aParte: ["Certidões estaduais e municipais", "Declarações em atraso", GOVERNO] },
  "defesa-exclusao-simples-nacional": { inclui: "Defesa de 1 aviso de exclusão do Simples", aParte: ["As parcelas das dívidas", "Declarações em atraso", GOVERNO] },
  "registro-de-associacoes-terceiro-setor": { inclui: "Estatuto, ata, registro e CNPJ de 1 associação", aParte: ["Certificações posteriores", "Contabilidade mensal", ORGAOS] },
  "processos-digitais-dossie-ecac": { inclui: "1 processo no e-CAC, com acompanhamento até a decisão", aParte: ["Outros processos ou recursos", ORGAOS] },
  "apoio-contabil-advogados": { inclui: "1 parecer ou cálculo contábil", aParte: ["Novos cálculos, quesitos ou impugnações", "Custas do processo"] },
};

// Quem chega pela tela de agendamento escolhe só o assunto.
const SLUG_DO_ASSUNTO: Record<string, string> = {
  "cpf-pendente": "regularizar-cpf-suspenso-pendente",
  "malha-fina": "malha-fina-imposto-de-renda",
  "restituicao-travada": "malha-fina-imposto-de-renda",
  "ir-declaracao": "declaracao-irpf-atrasada-anos-anteriores",
  decore: "decore-contador-declaracao-renda",
  "gcap-venda": "ganho-de-capital-gcap-imoveis",
  "carne-leao": "carne-leao-autonomos-exterior",
  "parcelamento-pf": "cnd-pessoa-fisica-receita-federal",
  "isencao-molestia": "isencao-irpf-molestia-grave",
  "guias-das": "regularizacao-mei-das-atrasado",
  "dasn-simei": "declaracao-anual-dasn-simei-atrasada",
  "parcelamento-pj": "parcelamento-divida-ativa-mei-pgfn",
  "desenquadramento-mei": "desenquadramento-mei-para-microempresa",
  "cnd-pj": "certidoes-negativas-cnd-mei",
  "abertura-empresa": "abertura-de-empresa-cnpj",
  "cnpj-inapto": "regularizacao-cnpj-inapto-omissao",
  "baixa-cnpj": "baixa-encerramento-cnpj-com-dividas",
  "alteracao-contratual": "alteracao-contratual-socios-cnae",
  "defesa-exclusao": "defesa-exclusao-simples-nacional",
  associacoes: "registro-de-associacoes-terceiro-setor",
  "processos-ecac": "processos-digitais-dossie-ecac",
  "advogados-apoio": "apoio-contabil-advogados",
};

const GERAL: Cobertura = { inclui: "O serviço escolhido, para 1 pendência ou 1 período", aParte: ["Outras pendências, anos ou serviços", GOVERNO] };

/** O assunto do caso (que decide as perguntas e os documentos pedidos) de cada serviço. */
export function assuntoDoServico(slug: string): string {
  if (slug === "declaracao-saida-definitiva-pais") return "ir-declaracao";
  return Object.entries(SLUG_DO_ASSUNTO).find(([, s]) => s === slug)?.[0] ?? "outro";
}

export function coberturaDe(ref?: { slug?: string | null; assuntoId?: string | null }): Cobertura {
  return POR_SERVICO[ref?.slug || ""] || POR_SERVICO[SLUG_DO_ASSUNTO[ref?.assuntoId || ""] || ""] || GERAL;
}

export const REGRA_DO_CARDAPIO = "Cada serviço é cobrado separadamente. Se aparecer algo a mais, você recebe o valor antes e só fazemos com a sua aprovação.";

export function textoCobertura(): string {
  return `O valor cobre o serviço escolhido, para uma pendência ou um período. ${REGRA_DO_CARDAPIO} Impostos, multas e taxas de órgãos públicos não fazem parte do honorário, salvo quando a página do serviço disser o contrário.`;
}
