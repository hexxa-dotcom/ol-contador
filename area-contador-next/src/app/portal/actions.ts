"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import * as asaas from "@/lib/asaas";
import { enderecoCompleto, type Endereco } from "@/lib/endereco";
import { transcreverAudio } from "@/lib/ia";
import { iniciarPrazoExpress } from "@/lib/pagamento";
import { avisarCaixaPostalDoCliente, avisarDocumentoDoCliente, avisarMensagemDoCliente, avisarRelatoDoCliente } from "@/lib/alertas";

async function requirePortalClient() {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return null;
  const { data: client } = await supabase.from("clientes").select("id").eq("user_id", userId).maybeSingle();
  if (!client) return null;
  return { supabase, clientId: client.id };
}

// Chamado depois de um updateUser({password}) bem-sucedido no navegador —
// grava de verdade que o cliente já tem senha, pra não depender só do
// localStorage (que reseta a cada aparelho/navegador novo).
export async function marcarSenhaDefinida() {
  const ctx = await requirePortalClient();
  if (!ctx) return { ok: false as const };
  await ctx.supabase.from("clientes").update({ senha_definida: true }).eq("id", ctx.clientId);
  revalidatePath("/portal");
  return { ok: true as const };
}

export async function getDocumentDownloadUrl(documentId: number) {
  const ctx = await requirePortalClient();
  if (!ctx) return { ok: false as const, message: "Sessão expirada." };
  const { data: document } = await ctx.supabase.from("documentos").select("id,cliente_ref,storage_path").eq("id", documentId).maybeSingle();
  if (!document || document.cliente_ref !== ctx.clientId) return { ok: false as const, message: "Documento não encontrado." };
  const { data: signed, error } = await ctx.supabase.storage.from("documentos").createSignedUrl(document.storage_path, 3600);
  if (error || !signed) return { ok: false as const, message: "Não foi possível gerar o link de download." };
  return { ok: true as const, url: signed.signedUrl };
}

// O documento sobe do navegador direto pro banco; o portal chama isto logo
// depois pra equipe ser avisada. A checagem de dono fica em alertas.ts.
export async function avisarDocumentoEnviado(documentId: number) {
  const ctx = await requirePortalClient();
  if (!ctx || !Number.isInteger(documentId)) return { ok: false as const };
  const admin = adminClient();
  if (admin) await avisarDocumentoDoCliente(admin, ctx.clientId, documentId);
  return { ok: true as const };
}

// Documento enviado pela área do cliente: além de ir para a lista de
// documentos, entra na conversa, para tudo ficar registrado num lugar só.
// A equipe vê a mensagem com o botão "Abrir documento" (casado pelo nome).
export async function registrarDocumentoNaConversa(documentId: number) {
  const ctx = await requirePortalClient();
  if (!ctx || !Number.isInteger(documentId)) return { ok: false as const };
  const { data: document } = await ctx.supabase.from("documentos").select("id,cliente_ref,file_name").eq("id", documentId).maybeSingle();
  if (!document || document.cliente_ref !== ctx.clientId) return { ok: false as const };
  const now = new Date();
  const { data } = await ctx.supabase
    .from("mensagens")
    .insert({
      id: crypto.randomUUID(),
      cliente_id: ctx.clientId,
      sender: "client",
      text: `Enviei o documento ${document.file_name}`,
      type: "document",
      doc_name: document.file_name,
      created_at: now.toISOString(),
      time: new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(now),
    })
    .select("id,created_at")
    .single();
  const admin = adminClient();
  if (admin) await avisarDocumentoDoCliente(admin, ctx.clientId, documentId);
  revalidatePath("/portal");
  return { ok: true as const, id: data?.id ?? null, createdAt: data?.created_at ?? now.toISOString() };
}

export async function sendPortalMessage(text: string) {
  const ctx = await requirePortalClient();
  if (!ctx) return { ok: false as const, message: "Sessão expirada." };
  const trimmed = text.trim().slice(0, 4000);
  if (!trimmed) return { ok: false as const, message: "Escreva uma mensagem." };
  const now = new Date();
  const { data, error } = await ctx.supabase
    .from("mensagens")
    .insert({
      id: crypto.randomUUID(),
      cliente_id: ctx.clientId,
      sender: "client",
      text: trimmed,
      type: "text",
      created_at: now.toISOString(),
      time: new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(now),
    })
    .select("id,cliente_id,sender,text,type,doc_name,duration,time,created_at,read_at,seq")
    .single();
  if (error || !data) return { ok: false as const, message: "Não foi possível enviar a mensagem." };
  const admin = adminClient();
  if (admin) await avisarMensagemDoCliente(admin, ctx.clientId, trimmed, "portal");
  revalidatePath("/portal");
  return {
    ok: true as const,
    data: {
      id: data.id,
      sender: data.sender,
      text: data.text,
      type: data.type,
      docName: data.doc_name,
      duration: data.duration,
      transcricao: null,
      time: data.time,
      createdAt: data.created_at,
      readAt: data.read_at,
      seq: data.seq,
    },
  };
}

// O áudio em si já foi enviado pro Storage + inserido em `documentos` pelo
// browser (client RLS, uploaded_by="client") antes de chamar esta action —
// aqui só anuncia a mensagem no chat, igual sendPortalMessage. Acessibilidade:
// alternativa a digitar pra quem tem dificuldade de escrita ou baixa
// familiaridade com tecnologia.
export async function sendPortalAudioMessage(input: { fileName: string; duration: string }) {
  const ctx = await requirePortalClient();
  if (!ctx) return { ok: false as const, message: "Sessão expirada." };
  if (!input.fileName) return { ok: false as const, message: "Áudio inválido." };
  const { data: document } = await ctx.supabase
    .from("documentos")
    .select("id,cliente_ref,file_name,storage_path,mime")
    .eq("cliente_ref", ctx.clientId)
    .eq("file_name", input.fileName)
    .maybeSingle();
  if (!document) return { ok: false as const, message: "O áudio foi salvo, mas não foi possível anunciá-lo no chat." };
  const transcricao = await transcreverAudioDocumento(document);
  const now = new Date();
  const { data, error } = await ctx.supabase
    .from("mensagens")
    .insert({
      id: crypto.randomUUID(),
      cliente_id: ctx.clientId,
      sender: "client",
      text: `Mensagem de Áudio (${input.duration})`,
      type: "audio",
      doc_name: document.file_name,
      duration: input.duration,
      transcricao,
      created_at: now.toISOString(),
      time: new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(now),
    })
    .select("id,cliente_id,sender,text,type,doc_name,duration,transcricao,time,created_at,read_at,seq")
    .single();
  if (error || !data) return { ok: false as const, message: "O áudio foi salvo, mas não foi possível anunciá-lo no chat." };
  const admin = adminClient();
  if (admin) await avisarMensagemDoCliente(admin, ctx.clientId, transcricao ? `Áudio: ${transcricao}` : `Áudio (${input.duration})`, "portal");
  revalidatePath("/portal");
  return {
    ok: true as const,
    data: {
      id: data.id,
      sender: data.sender,
      text: data.text,
      type: data.type,
      docName: data.doc_name,
      duration: data.duration,
      transcricao: data.transcricao,
      time: data.time,
      createdAt: data.created_at,
      readAt: data.read_at,
      seq: data.seq,
    },
  };
}

// Baixa o áudio recém-salvo (via service_role, funciona mesmo se a RLS do
// client não permitir leitura direta do Storage) e transcreve pelo Whisper
// da Groq. Nunca derruba o envio — se falhar, a mensagem de áudio segue
// normal, só sem o texto pesquisável.
async function transcreverAudioDocumento(document: { storage_path: string; file_name: string; mime: string | null }): Promise<string | null> {
  const admin = adminClient();
  if (!admin) return null;
  const { data: blob } = await admin.storage.from("documentos").download(document.storage_path);
  if (!blob) return null;
  const buffer = Buffer.from(await blob.arrayBuffer());
  return transcreverAudio(admin, buffer, document.mime || "audio/webm", document.file_name);
}

// O áudio em si já foi enviado pro Storage + inserido em `documentos` pelo
// browser (client RLS) antes de chamar esta action — aqui transcreve e
// guarda o resultado em ai_extracted, no mesmo formato que a leitura de
// documento por IA já usa (tipo/resumo), pra aparecer no prontuário do
// contador sem precisar de UI nova. Acessibilidade: cliente relata o caso
// por voz na triagem em vez de digitar.
export async function attachTriagemAudio(input: { fileName: string; duration: string }) {
  const ctx = await requirePortalClient();
  if (!ctx) return { ok: false as const, message: "Sessão expirada." };
  if (!input.fileName) return { ok: false as const, message: "Áudio inválido." };
  const { data: document } = await ctx.supabase
    .from("documentos")
    .select("id,cliente_ref,file_name,storage_path,mime")
    .eq("cliente_ref", ctx.clientId)
    .eq("file_name", input.fileName)
    .maybeSingle();
  if (!document) return { ok: false as const, message: "O áudio foi salvo, mas não foi possível processá-lo." };
  const transcricao = await transcreverAudioDocumento(document);
  const { error } = await ctx.supabase
    .from("documentos")
    .update({ ai_extracted: { tipo: "Relato em áudio", resumo: transcricao || "Não foi possível transcrever este áudio." } as never })
    .eq("id", document.id);
  if (error) return { ok: false as const, message: "Áudio salvo, mas não foi possível registrar a transcrição." };
  revalidatePath("/portal");
  return { ok: true as const, transcricao, message: transcricao ? "Áudio enviado e transcrito." : "Áudio enviado, mas a transcrição não ficou pronta." };
}

export async function sendPortalMailMessage(input: { assunto: string; mensagem: string }) {
  const ctx = await requirePortalClient();
  if (!ctx) return { ok: false as const, message: "Sessão expirada." };
  const assunto = input.assunto.trim().slice(0, 160) || "Outro assunto";
  const mensagem = input.mensagem.trim().slice(0, 4000);
  if (!mensagem) return { ok: false as const, message: "Escreva uma mensagem." };
  const { data, error } = await ctx.supabase
    .from("caixa_postal")
    // Mensagem nova sempre reabre o assunto — status "aberto" por padrão
    // mesmo que as mensagens anteriores da mesma conversa estejam "encerrado".
    .insert({ cliente_ref: ctx.clientId, remetente: "cliente", mensagem, assunto, status: "aberto" })
    .select("id,assunto,mensagem,remetente,lida,status,created_at")
    .single();
  if (error || !data) return { ok: false as const, message: "Não foi possível enviar sua mensagem agora." };
  const admin = adminClient();
  if (admin) await avisarCaixaPostalDoCliente(admin, ctx.clientId, assunto, mensagem);
  revalidatePath("/portal");
  return { ok: true as const, data: { id: data.id, assunto: data.assunto, mensagem: data.mensagem, remetente: data.remetente, lida: data.lida, status: data.status, createdAt: data.created_at } };
}

export async function markPortalMessagesRead() {
  const ctx = await requirePortalClient();
  if (!ctx) return { ok: false as const };
  const { error } = await ctx.supabase.rpc("marcar_lidas", { p_cliente_id: ctx.clientId });
  return { ok: !error };
}

// Marca como lida tudo que veio do contador na Caixa Postal — quem abre a
// thread é quem "lê", nunca as próprias mensagens. Mesmo contrato do
// /api/caixa-postal/marcar-lida do legado.
export async function markMailRead() {
  const ctx = await requirePortalClient();
  if (!ctx) return { ok: false as const };
  const { error } = await ctx.supabase.from("caixa_postal").update({ lida: true }).eq("cliente_ref", ctx.clientId).eq("remetente", "contador").eq("lida", false);
  if (error) return { ok: false as const };
  revalidatePath("/portal");
  return { ok: true as const };
}

async function garantirEndereco(clientId: string, novo?: Endereco): Promise<string | null> {
  const admin = adminClient();
  if (!admin) return "Serviço indisponível.";
  const { data: atual } = await admin.from("clientes").select("cep,endereco,numero,bairro,cidade,estado").eq("id", clientId).maybeSingle();
  if (enderecoCompleto(atual)) return null;
  if (!novo || !enderecoCompleto(novo)) return "Preencha o endereço para a nota fiscal antes de enviar.";
  const dados = {
    cep: novo.cep.trim().slice(0, 9),
    endereco: novo.endereco.trim().slice(0, 180),
    numero: novo.numero.trim().slice(0, 20),
    bairro: novo.bairro.trim().slice(0, 100),
    cidade: novo.cidade.trim().slice(0, 100),
    estado: novo.estado.trim().toUpperCase().slice(0, 2),
  };
  const { error } = await admin.from("clientes").update(dados).eq("id", clientId);
  if (error) return "Não foi possível salvar o endereço.";
  const { data: cob } = await admin.from("cobrancas").select("asaas_customer_id").eq("cliente_ref", clientId).not("asaas_customer_id", "is", null).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (cob?.asaas_customer_id) {
    try {
      await asaas.atualizarEnderecoCliente(cob.asaas_customer_id, dados);
    } catch (e) {
      console.error("endereço não atualizado no Asaas:", (e as Error).message);
    }
  }
  return null;
}

// Mesma linha do começo ao fim: salvar rascunho e enviar não criam registros
// diferentes, só mudam o status da triagem ativa (não arquivada) do cliente —
// mesmo contrato do POST /api/triagem do legado.
export async function saveTriagem(input: { assunto: string | null; descricao: string; respostas: Record<string, string>; enviar: boolean; endereco?: Endereco }) {
  const ctx = await requirePortalClient();
  if (!ctx) return { ok: false as const, message: "Sessão expirada." };

  // Sem endereço não há nota fiscal: o primeiro envio só passa com ele.
  if (input.enviar) {
    const falha = await garantirEndereco(ctx.clientId, input.endereco);
    if (falha) return { ok: false as const, message: falha };
  }

  const { data: triagemRows } = await ctx.supabase
    .from("triagens")
    .select("id,status,enviada_at")
    .eq("cliente_ref", ctx.clientId)
    .neq("status", "arquivada")
    .order("created_at", { ascending: false })
    .limit(1);
  const aberta = triagemRows && triagemRows.length ? triagemRows[0] : null;

  const status = input.enviar ? "enviada" : undefined;
  // enviada_at marca a primeira entrega — complementar depois não reescreve.
  const enviadaAt = input.enviar && (!aberta || !aberta.enviada_at) ? new Date().toISOString() : undefined;

  const query = aberta
    ? ctx.supabase
        .from("triagens")
        .update({ assunto: input.assunto, descricao: input.descricao.slice(0, 4000), respostas: input.respostas as never, ...(status ? { status } : {}), ...(enviadaAt ? { enviada_at: enviadaAt } : {}) })
        .eq("id", aberta.id)
        .select("id,assunto,descricao,status,respostas,enviada_at")
        .single()
    : ctx.supabase
        .from("triagens")
        .insert({ cliente_ref: ctx.clientId, assunto: input.assunto, descricao: input.descricao.slice(0, 4000), respostas: input.respostas as never, ...(status ? { status } : {}), ...(enviadaAt ? { enviada_at: enviadaAt } : {}) })
        .select("id,assunto,descricao,status,respostas,enviada_at")
        .single();
  const { data, error } = await query;
  if (error || !data) return { ok: false as const, message: "Não foi possível salvar." };

  if (input.enviar) {
    await ctx.supabase.rpc("concluir_onboarding_cliente");
    const { data: atendimentoId } = await ctx.supabase.rpc("confirmar_triagem_atendimento_express");
    const admin = adminClient();
    if (admin && atendimentoId) await iniciarPrazoExpress(admin, Number(atendimentoId));
    if (admin) await avisarRelatoDoCliente(admin, ctx.clientId, input.assunto, input.descricao, Boolean(aberta?.enviada_at));
  }

  revalidatePath("/portal");
  return {
    ok: true as const,
    data: { id: data.id, assunto: data.assunto, descricao: data.descricao, status: data.status, respostas: data.respostas, enviadaEm: data.enviada_at },
  };
}

// Avaliação pós-atendimento — mesmo contrato do POST /api/avaliacoes do
// legado: só aceita relatório já entregue e do próprio cliente, e evita nota
// duplicada pelo caso_ref.
export async function submitAvaliacao(input: { relatorioId: number; nota: number; comentario: string | null }) {
  const ctx = await requirePortalClient();
  if (!ctx) return { ok: false as const, message: "Sessão expirada." };
  const nota = Math.min(5, Math.max(1, Math.round(input.nota)));

  const { data: relatorio } = await ctx.supabase.from("relatorios").select("id,cliente_ref,caso_ref,status").eq("id", input.relatorioId).maybeSingle();
  if (!relatorio || relatorio.cliente_ref !== ctx.clientId || relatorio.status !== "entregue") {
    return { ok: false as const, message: "Relatório inválido para avaliação." };
  }

  const casoRef = relatorio.caso_ref;
  if (casoRef) {
    const { data: existente } = await ctx.supabase.from("avaliacoes").select("id,nota").eq("caso_ref", casoRef).maybeSingle();
    if (existente) return { ok: true as const, nota: existente.nota };
  }

  const { data, error } = await ctx.supabase
    .from("avaliacoes")
    .insert({ cliente_ref: ctx.clientId, relatorio_id: input.relatorioId, caso_ref: casoRef, nota, comentario: input.comentario?.trim().slice(0, 2000) || null })
    .select("id,nota")
    .single();
  if (error || !data) return { ok: false as const, message: "Não consegui enviar sua avaliação agora. Tente de novo em instantes." };

  revalidatePath("/portal");
  return { ok: true as const, nota: data.nota };
}
