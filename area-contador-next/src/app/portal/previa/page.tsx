import "../../site.css";
import { notFound } from "next/navigation";
import { AreaCliente } from "@/components/area-cliente";
import type { DadosArea } from "@/lib/area-cliente";

// Prévia da área do cliente com dados de exemplo, só no computador de
// desenvolvimento (em produção não existe). Serve para conferir o desenho.
export const metadata = { title: "Prévia da área", robots: "noindex" };

const agora = Date.now();
const ha = (horas: number) => new Date(agora - horas * 3600_000).toISOString();

const EXEMPLO: DadosArea = {
  cliente: { id: "previa", nome: "Mariana Souza", email: "mariana@exemplo.com", enderecoCompleto: true },
  pedidos: [
    {
      chave: "express-1",
      titulo: "Malha fina do imposto de renda",
      protocolo: "OC-E000142",
      status: "em_execucao",
      statusTexto: "Em andamento",
      etapa: "andamento",
      ativo: true,
      contratadoEm: ha(50),
      previsao: new Date(agora + 2 * 86400_000).toISOString(),
      concluidoEm: null,
      precisaGovBr: true,
    },
    {
      chave: "express-0",
      titulo: "Certidão negativa (CND)",
      protocolo: "OC-E000098",
      status: "concluido",
      statusTexto: "Concluído",
      etapa: "concluido",
      ativo: false,
      contratadoEm: ha(900),
      previsao: null,
      concluidoEm: ha(860),
      precisaGovBr: false,
    },
  ],
  caso: { assunto: "malha-fina", descricao: "Recebi uma carta da Receita sobre o IR de 2024.", enviado: true },
  conversa: [
    { id: "c1", origem: "chat", autor: "cliente", texto: "Oi! Recebi uma carta da Receita dizendo que caí na malha fina. O que eu faço?", titulo: null, tipo: "text", docNome: null, quando: ha(49), lida: true },
    { id: "c2", origem: "chat", autor: "equipe", texto: "Oi, Mariana! Já estamos com o seu caso. Pode mandar uma foto da carta e o informe de rendimentos do banco?", titulo: null, tipo: "text", docNome: null, quando: ha(48), lida: true },
    { id: "c3", origem: "chat", autor: "cliente", texto: "Enviei o documento carta-receita.pdf", titulo: null, tipo: "document", docNome: "carta-receita.pdf", quando: ha(47), lida: true },
    { id: "c4", origem: "caixa", autor: "equipe", texto: "Recebi. O motivo é uma despesa médica sem recibo. Já estou preparando a retificadora.", titulo: null, tipo: "text", docNome: null, quando: ha(3), lida: false },
  ],
  documentos: [
    { id: 3, nome: "retificadora-rascunho.pdf", mime: "application/pdf", tamanho: 182_000, meu: false, quando: ha(2) },
    { id: 2, nome: "informe-banco.pdf", mime: "application/pdf", tamanho: 96_000, meu: true, quando: ha(46) },
    { id: 1, nome: "carta-receita.pdf", mime: "application/pdf", tamanho: 1_200_000, meu: true, quando: ha(47) },
  ],
  resultados: [],
};

export default async function Previa({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { estado } = await searchParams;
  if (estado === "vazio") return <AreaCliente dados={{ ...EXEMPLO, pedidos: [], conversa: [], documentos: [] }} />;
  if (estado === "caso") {
    const [primeiro, ...resto] = EXEMPLO.pedidos;
    return (
      <AreaCliente
        dados={{
          ...EXEMPLO,
          cliente: { ...EXEMPLO.cliente, enderecoCompleto: false },
          caso: { assunto: null, descricao: "", enviado: false },
          pedidos: [{ ...primeiro, status: "aguardando_triagem", statusTexto: "Esperando você contar o caso", etapa: "caso", previsao: null }, ...resto],
        }}
      />
    );
  }
  return <AreaCliente dados={EXEMPLO} />;
}
