import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { protocoloAtendimento } from "@/lib/protocolo";
import { enderecoCompleto } from "@/lib/endereco";

// Área do cliente (17/12/2026): só o que o cliente usa de verdade —
// o andamento do pedido, a conversa com a equipe e os documentos.

export type EtapaPedido = "contratado" | "caso" | "andamento" | "concluido";

export type Pedido = {
  chave: string;
  titulo: string;
  protocolo: string;
  status: string;
  statusTexto: string;
  etapa: EtapaPedido;
  ativo: boolean;
  contratadoEm: string | null;
  previsao: string | null;
  concluidoEm: string | null;
  precisaGovBr: boolean;
};

export type ItemConversa = {
  id: string;
  origem: "chat" | "caixa";
  autor: "cliente" | "equipe" | "sistema";
  texto: string;
  titulo: string | null;
  tipo: string | null;
  docNome: string | null;
  quando: string;
  lida: boolean;
};

export type DocumentoArea = {
  id: number;
  nome: string;
  mime: string | null;
  tamanho: number | null;
  meu: boolean;
  quando: string | null;
};

export type ResultadoArea = {
  id: number;
  titulo: string;
  entregueEm: string | null;
  createdAt: string;
  tipoRelatorio: string;
  documentoId: number | null;
  pdf: {
    id: number;
    versao: number;
    tipoRelatorio: string;
    titulo: string | null;
    clienteNome: string | null;
    clienteCpf: string | null;
    problema: string | null;
    solucao: string | null;
    oqueFeito: string | null;
    comoFeito: string | null;
    pendencias: string | null;
    contadorAssinatura: string | null;
    contadorNome: string | null;
    contadorCrc: string | null;
    codigoValidacao: string;
    entregueEm: string | null;
    createdAt: string;
  };
  proximoPasso: string | null;
};

export type DadosArea = {
  cliente: {
    id: string;
    nome: string;
    email: string | null;
    enderecoCompleto: boolean;
  };
  pedidos: Pedido[];
  caso: { assunto: string | null; descricao: string; enviado: boolean };
  conversa: ItemConversa[];
  documentos: DocumentoArea[];
  resultados: ResultadoArea[];
};

const STATUS_TEXTO: Record<string, string> = {
  aguardando_triagem: "Esperando você contar o caso",
  em_analise: "Em análise pela equipe",
  em_execucao: "Em andamento",
  aguardando_documentos: "Esperando um documento seu",
  pronto_envio: "Quase pronto",
  concluido: "Concluído",
  cancelado: "Cancelado",
  // Atendimentos antigos, do tempo em que havia horário marcado.
  pending: "Em andamento",
  confirmed: "Em andamento",
  done: "Concluído",
  cancelled: "Cancelado",
};

function etapaDoStatus(status: string, casoEnviado: boolean): EtapaPedido {
  if (status === "concluido" || status === "done") return "concluido";
  if (status === "aguardando_triagem") return casoEnviado ? "andamento" : "caso";
  if (["em_analise", "em_execucao", "aguardando_documentos", "pronto_envio", "pending", "confirmed"].includes(status)) return "andamento";
  return "contratado";
}

export async function carregarAreaCliente(supabase: SupabaseClient<Database>, clienteId: string): Promise<DadosArea> {
  const [clienteR, expressR, agendamentosR, triagemR, documentosR, mensagensR, caixaR, relatoriosR, anexosR, servicosR] = await Promise.all([
    supabase.from("clientes").select("id,name,email,cep,endereco,numero,bairro,cidade,estado,prazo_estimado_conclusao").eq("id", clienteId).single(),
    supabase.from("atendimentos_express").select("id,servico_id,assunto,status,contratado_em,prazo_conclusao_em,concluido_em").eq("cliente_ref", clienteId).order("contratado_em", { ascending: false }).limit(20),
    supabase.from("agendamentos").select("id,date,status,tax_type").eq("cliente_ref", clienteId).order("id", { ascending: false }).limit(20),
    supabase.from("triagens").select("id,assunto,descricao,status").eq("cliente_ref", clienteId).neq("status", "arquivada").order("created_at", { ascending: false }).limit(1),
    supabase.from("documentos").select("id,file_name,mime,size_bytes,uploaded_by,created_at").eq("cliente_ref", clienteId).order("created_at", { ascending: false }).limit(200),
    supabase.from("mensagens").select("id,sender,text,type,doc_name,created_at,read_at,seq,canal").eq("cliente_id", clienteId).neq("canal", "whatsapp").order("seq", { ascending: true }).limit(500),
    supabase.from("caixa_postal").select("id,assunto,mensagem,remetente,lida,created_at").eq("cliente_ref", clienteId).order("created_at", { ascending: true }).limit(300),
    supabase
      .from("relatorios")
      .select("id,titulo,status,tipo_relatorio,entregue_em,created_at,codigo_validacao,cliente_nome,cliente_cpf,problema,solucao,oque_feito,como_feito,pendencias,contador_assinatura,contador_nome,contador_crc,versao,prazo_proximo_passo")
      .eq("cliente_ref", clienteId)
      .eq("status", "entregue")
      .order("created_at", { ascending: false })
      .limit(30),
    supabase.from("relatorio_anexos").select("relatorio_id,documento_id").eq("cliente_ref", clienteId).eq("visivel_cliente", true),
    supabase.from("servicos").select("id,name"),
  ]);

  if (clienteR.error || !clienteR.data) throw clienteR.error || new Error("cliente_nao_encontrado");
  const c = clienteR.data;

  const nomeServico: Record<string, string> = {};
  (servicosR.data ?? []).forEach((s) => (nomeServico[s.id] = s.name));

  const triagem = triagemR.data?.[0] ?? null;
  const casoEnviado = triagem?.status === "enviada";

  const pedidos: Pedido[] = [
    ...(expressR.data ?? []).map((e) => {
      const etapa = etapaDoStatus(e.status, casoEnviado);
      const ativo = e.status !== "concluido" && e.status !== "cancelado";
      return {
        chave: `express-${e.id}`,
        titulo: e.assunto || (e.servico_id ? nomeServico[e.servico_id] : null) || "Atendimento",
        protocolo: protocoloAtendimento("express", e.id),
        status: e.status,
        statusTexto: STATUS_TEXTO[e.status] || "Em andamento",
        etapa,
        ativo,
        contratadoEm: e.contratado_em,
        // O prazo só corre depois que o caso chega; antes disso não há previsão.
        previsao: e.status === "aguardando_triagem" ? null : (ativo ? c.prazo_estimado_conclusao : null) || e.prazo_conclusao_em || null,
        concluidoEm: e.concluido_em,
        // Pessoa física: a equipe entra no gov.br do cliente (cofre da área).
        precisaGovBr: e.servico_id === "pf",
      };
    }),
    ...(agendamentosR.data ?? []).map((a) => {
      const status = a.status || "pending";
      return {
        chave: `agendado-${a.id}`,
        titulo: a.tax_type || "Atendimento",
        protocolo: protocoloAtendimento("agendado", a.id),
        status,
        statusTexto: STATUS_TEXTO[status] || "Em andamento",
        etapa: etapaDoStatus(status, true),
        ativo: status !== "done" && status !== "cancelled",
        contratadoEm: null,
        previsao: null,
        concluidoEm: null,
        precisaGovBr: false,
      };
    }),
  ].sort((a, b) => Number(b.ativo) - Number(a.ativo));

  const conversa: ItemConversa[] = [
    ...(mensagensR.data ?? []).map((m) => ({
      id: `chat-${m.id}`,
      origem: "chat" as const,
      autor: (m.sender === "client" ? "cliente" : m.sender === "system" ? "sistema" : "equipe") as ItemConversa["autor"],
      texto: m.text || "",
      titulo: null,
      tipo: m.type,
      docNome: m.doc_name,
      quando: m.created_at || new Date(0).toISOString(),
      lida: Boolean(m.read_at),
    })),
    ...(caixaR.data ?? []).map((m) => ({
      id: `caixa-${m.id}`,
      origem: "caixa" as const,
      autor: (m.remetente === "cliente" ? "cliente" : "equipe") as ItemConversa["autor"],
      texto: m.mensagem,
      titulo: m.assunto && m.assunto !== "Outro assunto" ? m.assunto : null,
      tipo: "text",
      docNome: null,
      quando: m.created_at,
      lida: m.lida,
    })),
  ].sort((a, b) => a.quando.localeCompare(b.quando));

  const docDoRelatorio: Record<number, number> = {};
  (anexosR.data ?? []).forEach((a) => {
    if (a.documento_id && !docDoRelatorio[a.relatorio_id]) docDoRelatorio[a.relatorio_id] = a.documento_id;
  });

  return {
    cliente: {
      id: c.id,
      nome: c.name,
      email: c.email,
      enderecoCompleto: enderecoCompleto(c),
    },
    pedidos,
    caso: { assunto: triagem?.assunto ?? null, descricao: triagem?.descricao ?? "", enviado: casoEnviado },
    conversa,
    documentos: (documentosR.data ?? [])
      // Áudios do chat antigo ficam fora da lista de documentos.
      .filter((d) => !(d.mime || "").startsWith("audio/"))
      .map((d) => ({ id: d.id, nome: d.file_name, mime: d.mime, tamanho: d.size_bytes, meu: d.uploaded_by === "client", quando: d.created_at })),
    resultados: (relatoriosR.data ?? []).map((r) => ({
      id: r.id,
      titulo: r.titulo || "Resultado do atendimento",
      entregueEm: r.entregue_em,
      createdAt: r.created_at,
      tipoRelatorio: r.tipo_relatorio,
      documentoId: r.tipo_relatorio === "documento" ? docDoRelatorio[r.id] ?? null : null,
      proximoPasso: r.pendencias,
      pdf: {
        id: r.id,
        versao: r.versao,
        tipoRelatorio: r.tipo_relatorio,
        titulo: r.titulo,
        clienteNome: r.cliente_nome,
        clienteCpf: r.cliente_cpf,
        problema: r.problema,
        solucao: r.solucao,
        oqueFeito: r.oque_feito,
        comoFeito: r.como_feito,
        pendencias: r.pendencias,
        contadorAssinatura: r.contador_assinatura,
        contadorNome: r.contador_nome,
        contadorCrc: r.contador_crc,
        codigoValidacao: r.codigo_validacao,
        entregueEm: r.entregue_em,
        createdAt: r.created_at,
      },
    })),
  };
}
