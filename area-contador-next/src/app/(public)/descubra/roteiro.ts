// Perguntas do atendimento guiado. Cada caso aponta para uma página de serviço
// (de onde saem documentos, prazo e dúvidas) e para o assunto já marcado no
// agendamento (ids de /api/agendamento-opcoes).
export type Caso = { id: string; titulo: string; slug: string; assunto: string };
export type Tema = { id: string; titulo: string; resumo: string; pergunta?: string; casos: Caso[] };

export const TEMAS: Tema[] = [
  {
    id: "cpf",
    titulo: "Meu CPF ou minha renda",
    resumo: "CPF com problema ou comprovação de renda",
    pergunta: "O que você precisa resolver?",
    casos: [
      { id: "cpf", titulo: "Meu CPF está suspenso, cancelado ou pendente", slug: "regularizar-cpf-suspenso-pendente", assunto: "cpf-pendente" },
      { id: "decore", titulo: "Preciso comprovar minha renda (DECORE)", slug: "decore-contador-declaracao-renda", assunto: "decore" },
    ],
  },
  {
    id: "ir",
    titulo: "Imposto de renda",
    resumo: "Malha fina, carta da Receita, atraso, venda de bens",
    pergunta: "O que aconteceu?",
    casos: [
      { id: "malha", titulo: "Caí na malha fina, recebi carta ou a restituição travou", slug: "malha-fina-imposto-de-renda", assunto: "malha-fina" },
      { id: "atraso", titulo: "Não declarei ou declarei errado", slug: "declaracao-irpf-atrasada-anos-anteriores", assunto: "ir-declaracao" },
      { id: "venda", titulo: "Vendi um imóvel, carro ou outro bem", slug: "ganho-de-capital-gcap-imoveis", assunto: "gcap-venda" },
      { id: "autonomo", titulo: "Sou autônomo ou recebo do exterior", slug: "carne-leao-autonomos-exterior", assunto: "carne-leao" },
      { id: "saida", titulo: "Fui ou vou morar fora do Brasil", slug: "declaracao-saida-definitiva-pais", assunto: "ir-declaracao" },
      { id: "doenca", titulo: "Tenho doença grave e quero saber da isenção", slug: "isencao-irpf-molestia-grave", assunto: "isencao-molestia" },
      { id: "divida", titulo: "Tenho dívida ou preciso de certidão no meu CPF", slug: "cnd-pessoa-fisica-receita-federal", assunto: "parcelamento-pf" },
      { id: "espolio", titulo: "Falecimento na família ou inventário", slug: "irpf-espolio-inventario-falecido", assunto: "outro" },
    ],
  },
  {
    id: "mei",
    titulo: "Sou MEI",
    resumo: "Guias atrasadas, dívida, fechar ou crescer",
    pergunta: "O que você precisa no seu MEI?",
    casos: [
      { id: "das", titulo: "Estou com guias DAS atrasadas", slug: "regularizacao-mei-das-atrasado", assunto: "guias-das" },
      { id: "dasn", titulo: "Não entreguei a declaração anual", slug: "declaracao-anual-dasn-simei-atrasada", assunto: "dasn-simei" },
      { id: "divida", titulo: "Quero parcelar uma dívida do MEI", slug: "parcelamento-divida-ativa-mei-pgfn", assunto: "parcelamento-pj" },
      { id: "crescer", titulo: "Passei do limite ou quero virar microempresa", slug: "desenquadramento-mei-para-microempresa", assunto: "desenquadramento-mei" },
      { id: "fechar", titulo: "Quero fechar meu MEI", slug: "baixa-cancelamento-cnpj-mei", assunto: "outro" },
      { id: "certidao", titulo: "Preciso de certidão negativa", slug: "certidoes-negativas-cnd-mei", assunto: "cnd-pj" },
    ],
  },
  {
    id: "empresa",
    titulo: "Tenho ou quero abrir empresa",
    resumo: "Abertura, alteração, baixa e pendências",
    pergunta: "O que a sua empresa precisa?",
    casos: [
      { id: "abrir", titulo: "Quero abrir uma empresa", slug: "abertura-de-empresa-cnpj", assunto: "abertura-empresa" },
      { id: "inapto", titulo: "Meu CNPJ está inapto ou suspenso", slug: "regularizacao-cnpj-inapto-omissao", assunto: "cnpj-inapto" },
      { id: "baixa", titulo: "Quero fechar a empresa", slug: "baixa-encerramento-cnpj-com-dividas", assunto: "baixa-cnpj" },
      { id: "alterar", titulo: "Mudar sócios, atividade ou contrato", slug: "alteracao-contratual-socios-cnae", assunto: "alteracao-contratual" },
      { id: "dividas", titulo: "Parcelar dívidas da empresa", slug: "parcelamento-dividas-fiscais-empresas", assunto: "outro" },
      { id: "certidao", titulo: "Preciso de certidão negativa", slug: "emissao-cnd-conjunta-empresa-rfb-pgfn", assunto: "outro" },
      { id: "simples", titulo: "Recebi aviso de exclusão do Simples", slug: "defesa-exclusao-simples-nacional", assunto: "defesa-exclusao" },
      { id: "associacao", titulo: "Quero registrar uma associação", slug: "registro-de-associacoes-terceiro-setor", assunto: "associacoes" },
    ],
  },
];

// Terceira pergunta: ajuda a equipe a priorizar. A resposta vai junto no pedido.
export const URGENCIAS = [
  { id: "travado", titulo: "Sim, tem banco, conta ou crédito travado", nota: "Urgência: banco, conta ou crédito travado." },
  { id: "prazo", titulo: "Sim, tenho um prazo em carta ou notificação", nota: "Urgência: há prazo em carta ou notificação." },
  { id: "calma", titulo: "Não, quero resolver sem pressa", nota: "Sem urgência." },
];
