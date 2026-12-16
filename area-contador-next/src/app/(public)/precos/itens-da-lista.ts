import type { ServicoItem } from "@/lib/servicos";

// Nome curto de cada serviço na lista que abre dentro do card.
const NOME_CURTO: Record<string, string> = {
  "malha-fina-imposto-de-renda": "Malha fina",
  "regularizar-cpf-suspenso-pendente": "Regularizar CPF",
  "declaracao-irpf-atrasada-anos-anteriores": "Imposto de renda atrasado",
  "carne-leao-autonomos-exterior": "Carnê-leão (1 mês)",
  "cnd-pessoa-fisica-receita-federal": "Certidão negativa (CND)",
  "isencao-irpf-molestia-grave": "Isenção por moléstia grave",
  "irpf-espolio-inventario-falecido": "Espólio e inventário",
  "declaracao-saida-definitiva-pais": "Saída definitiva do país",
  "decore-contador-declaracao-renda": "DECORE",
  "ganho-de-capital-gcap-imoveis": "Ganho de capital",
  "regularizacao-mei-das-atrasado": "Guias do DAS atrasadas",
  "parcelamento-divida-ativa-mei-pgfn": "Dívida ativa (PGFN)",
  "declaracao-anual-dasn-simei-atrasada": "Declaração anual (DASN)",
  "certidoes-negativas-cnd-mei": "Certidões negativas",
  "baixa-cancelamento-cnpj-mei": "Fechar o MEI",
  "desenquadramento-mei-para-microempresa": "Passar de MEI para ME",
  "parcelamento-dividas-fiscais-empresas": "Parcelamento de dívidas",
  "baixa-encerramento-cnpj-com-dividas": "Baixa do CNPJ",
  "alteracao-contratual-socios-cnae": "Alteração contratual",
  "abertura-de-empresa-cnpj": "Abertura de empresa",
  "emissao-cnd-conjunta-empresa-rfb-pgfn": "Certidão negativa (CND)",
  "defesa-exclusao-simples-nacional": "Defesa de exclusão do Simples",
  "processos-digitais-dossie-ecac": "Processos no e-CAC",
  "registro-de-associacoes-terceiro-setor": "Registro de associações",
  "apoio-contabil-advogados": "Apoio a advogados e contadores",
  "regularizacao-cnpj-inapto-omissao": "CNPJ inapto (reativação)",
};

export type ItemDaLista = { slug: string; nome: string; centavos: number };

export function itensDaLista(servicos: ServicoItem[], categoria: ServicoItem["categorySlug"], centavosFixos?: number): ItemDaLista[] {
  return servicos
    .filter((s) => s.categorySlug === categoria)
    .map((s) => ({ slug: s.slug, nome: NOME_CURTO[s.slug] ?? s.shortTitle, centavos: centavosFixos ?? s.priceCents }))
    .sort((a, b) => a.centavos - b.centavos);
}

