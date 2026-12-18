"use client";

import { Fragment, useCallback, useEffect, useRef, useState, useTransition, type ChangeEvent, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUp, Check, Download, Eye, EyeOff, FileText, FolderOpen, KeyRound, ListChecks, LogOut,
  MessageCircle, Paperclip, ShieldCheck, Upload,
} from "lucide-react";
import type { DadosArea, DocumentoArea, ItemConversa, Pedido, ResultadoArea } from "@/lib/area-cliente";
import { getDocumentDownloadUrl, markMailRead, markPortalMessagesRead, registrarDocumentoNaConversa, saveTriagem, sendPortalMessage } from "@/app/portal/actions";
import { signOut } from "@/app/auth/actions";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import { baixarRelatorioPdf } from "@/lib/reportPdf";
import { EnderecoNota } from "@/components/endereco-nota";
import type { Endereco } from "@/lib/endereco";
import { HEXX_WHATSAPP_VISIVEL, linkWhatsApp } from "@/lib/contato";
import s from "./area-cliente.module.css";

type Aba = "pedido" | "conversa" | "documentos";
const ABAS: Aba[] = ["pedido", "conversa", "documentos"];
const TIPOS_ACEITOS = ["application/pdf", "image/png", "image/jpeg"];

const dataCurta = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", timeZone: "America/Sao_Paulo" }).format(new Date(iso.length === 10 ? `${iso}T12:00:00` : iso)).replace(".", "") : "";
const hora = (iso: string) => new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date(iso));
const dia = (iso: string) => {
  const d = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", timeZone: "America/Sao_Paulo" }).format(new Date(iso));
  const hoje = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", timeZone: "America/Sao_Paulo" }).format(new Date());
  return d === hoje ? "hoje" : d;
};
const tamanho = (bytes: number | null) => (!bytes ? "" : bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`);

// Abre a aba antes do await: no iPhone, abrir depois do await é bloqueado.
async function abrirDocumento(id: number, avisar: (t: string) => void) {
  const janela = window.open("", "_blank");
  const r = await getDocumentDownloadUrl(id);
  if (r.ok) {
    if (janela) janela.location.href = r.url;
    else window.location.href = r.url;
  } else {
    janela?.close();
    avisar(r.message);
  }
}

export function AreaCliente({ dados }: { dados: DadosArea }) {
  const router = useRouter();
  const [aba, setAba] = useState<Aba>("pedido");
  const [conversa, setConversa] = useState<ItemConversa[]>(dados.conversa);
  const [documentos, setDocumentos] = useState<DocumentoArea[]>(dados.documentos);
  const [enviandoArquivo, setEnviandoArquivo] = useState(false);
  const [aviso, setAviso] = useState("");
  const [largo, setLargo] = useState(false);
  const arquivoRef = useRef<HTMLInputElement>(null);
  const clienteId = dados.cliente.id;

  const avisar = useCallback((texto: string) => {
    setAviso(texto);
    window.setTimeout(() => setAviso((atual) => (atual === texto ? "" : atual)), 3800);
  }, []);

  // Voltar do celular volta de aba em vez de sair da área.
  useEffect(() => {
    const sincronizar = () => {
      const h = window.location.hash.replace("#", "") as Aba;
      setAba(ABAS.includes(h) ? h : "pedido");
    };
    sincronizar();
    window.addEventListener("popstate", sincronizar);
    const mq = window.matchMedia("(min-width: 960px)");
    const medir = () => setLargo(mq.matches);
    medir();
    mq.addEventListener("change", medir);
    return () => {
      window.removeEventListener("popstate", sincronizar);
      mq.removeEventListener("change", medir);
    };
  }, []);

  function irPara(destino: Aba) {
    setAba(destino);
    if (window.location.hash !== `#${destino}`) window.history.pushState(null, "", `#${destino}`);
    if (!largo) window.scrollTo({ top: 0 });
  }

  // Conversa e pedido ao vivo: resposta da equipe aparece sem recarregar.
  useEffect(() => {
    const supabase = createBrowserClient();
    if (!supabase) return;
    const canal = supabase
      .channel(`area-cliente-${clienteId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "mensagens", filter: `cliente_id=eq.${clienteId}` }, (payload) => {
        const m = payload.new as { id: string; sender: string; text: string | null; type: string | null; doc_name: string | null; created_at: string | null; read_at: string | null; canal?: string | null };
        if (m.canal === "whatsapp") return;
        const item: ItemConversa = {
          id: `chat-${m.id}`,
          origem: "chat",
          autor: m.sender === "client" ? "cliente" : m.sender === "system" ? "sistema" : "equipe",
          texto: m.text || "",
          titulo: null,
          tipo: m.type,
          docNome: m.doc_name,
          quando: m.created_at || new Date().toISOString(),
          lida: Boolean(m.read_at),
        };
        setConversa((itens) => (itens.some((i) => i.id === item.id) ? itens : [...itens, item]));
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "caixa_postal", filter: `cliente_ref=eq.${clienteId}` }, (payload) => {
        const m = payload.new as { id: number; assunto: string | null; mensagem: string; remetente: string; lida: boolean; created_at: string };
        const item: ItemConversa = {
          id: `caixa-${m.id}`,
          origem: "caixa",
          autor: m.remetente === "cliente" ? "cliente" : "equipe",
          texto: m.mensagem,
          titulo: m.assunto && m.assunto !== "Outro assunto" ? m.assunto : null,
          tipo: "text",
          docNome: null,
          quando: m.created_at,
          lida: m.lida,
        };
        setConversa((itens) => (itens.some((i) => i.id === item.id) ? itens : [...itens, item]));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "atendimentos_express", filter: `cliente_ref=eq.${clienteId}` }, () => router.refresh())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "documentos", filter: `cliente_ref=eq.${clienteId}` }, (payload) => {
        const d = payload.new as { id: number; file_name: string; mime: string | null; size_bytes: number | null; uploaded_by: string | null; created_at: string | null };
        if ((d.mime || "").startsWith("audio/")) return;
        setDocumentos((itens) => (itens.some((i) => i.id === d.id) ? itens : [{ id: d.id, nome: d.file_name, mime: d.mime, tamanho: d.size_bytes, meu: d.uploaded_by === "client", quando: d.created_at }, ...itens]));
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(canal);
    };
  }, [clienteId, router]);

  const naoLidas = conversa.filter((i) => i.autor === "equipe" && !i.lida).length;
  const conversaVisivel = largo || aba === "conversa";

  // Abriu a conversa: o que a equipe mandou passa a lido.
  useEffect(() => {
    if (!conversaVisivel || !naoLidas) return;
    const temChat = conversa.some((i) => i.autor === "equipe" && !i.lida && i.origem === "chat");
    const temCaixa = conversa.some((i) => i.autor === "equipe" && !i.lida && i.origem === "caixa");
    if (temChat) void markPortalMessagesRead();
    if (temCaixa) void markMailRead();
    setConversa((itens) => itens.map((i) => (i.autor === "equipe" ? { ...i, lida: true } : i)));
  }, [conversaVisivel, naoLidas, conversa]);

  async function enviarArquivo(arquivo: File) {
    if (!TIPOS_ACEITOS.includes(arquivo.type)) return avisar("Envie uma foto (JPG ou PNG) ou um PDF.");
    if (arquivo.size > 10 * 1024 * 1024) return avisar("O arquivo pode ter no máximo 10 MB.");
    const supabase = createBrowserClient();
    if (!supabase) return avisar("Sem conexão agora. Tente de novo.");
    setEnviandoArquivo(true);
    const nomeSeguro = arquivo.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120);
    const caminho = `${clienteId}/${Date.now()}_${nomeSeguro}`;
    try {
      const { error: erroStorage } = await supabase.storage.from("documentos").upload(caminho, arquivo, { contentType: arquivo.type, upsert: false });
      if (erroStorage) throw erroStorage;
      const { data: doc, error } = await supabase
        .from("documentos")
        .insert({ cliente_ref: clienteId, file_name: arquivo.name, mime: arquivo.type, size_bytes: arquivo.size, storage_path: caminho, uploaded_by: "client" })
        .select("id,file_name,mime,size_bytes,created_at")
        .single();
      if (error || !doc) throw error;
      setDocumentos((itens) => (itens.some((i) => i.id === doc.id) ? itens : [{ id: doc.id, nome: doc.file_name, mime: doc.mime, tamanho: doc.size_bytes, meu: true, quando: doc.created_at }, ...itens]));
      const r = await registrarDocumentoNaConversa(doc.id);
      if (r.ok && r.id) {
        const item: ItemConversa = { id: `chat-${r.id}`, origem: "chat", autor: "cliente", texto: `Enviei o documento ${doc.file_name}`, titulo: null, tipo: "document", docNome: doc.file_name, quando: r.createdAt, lida: false };
        setConversa((itens) => (itens.some((i) => i.id === item.id) ? itens : [...itens, item]));
      }
      avisar("Documento enviado. A equipe já foi avisada.");
    } catch {
      avisar("Não foi possível enviar o documento agora. Tente de novo.");
    } finally {
      setEnviandoArquivo(false);
    }
  }

  function escolherArquivo() {
    arquivoRef.current?.click();
  }

  function aoEscolher(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0];
    evento.target.value = "";
    if (arquivo) void enviarArquivo(arquivo);
  }

  const primeiroNome = dados.cliente.nome.split(/\s+/)[0] || "";
  const pedidoAtual = dados.pedidos[0] ?? null;

  return (
    <div className={s.pagina} data-aba={aba}>
      <input ref={arquivoRef} type="file" accept="application/pdf,image/png,image/jpeg" hidden onChange={aoEscolher} />

      <header className={s.topo}>
        <div className={s.topoLinha}>
          <Link href="/" className={s.marca} aria-label="Olá, Contador: página inicial">
            <Image src="/logo-light.svg" alt="" width={30} height={31} priority />
            <span>Olá<i>,</i> Contador<i>.</i></span>
          </Link>
          <form action={signOut}>
            <button type="submit" className={s.sair}>
              <LogOut size={15} aria-hidden="true" />
              <span>Sair</span>
            </button>
          </form>
        </div>
        <div className={s.saudacao}>
          <h1>Olá{primeiroNome ? `, ${primeiroNome}` : ""}</h1>
          <p>
            {pedidoAtual?.ativo
              ? `Seu pedido está: ${pedidoAtual.statusTexto.charAt(0).toLowerCase()}${pedidoAtual.statusTexto.slice(1)}.`
              : "Aqui você acompanha o pedido, conversa com a equipe e envia documentos."}
          </p>
        </div>
      </header>

      <main className={s.conteudo}>
        <section className={`${s.secao} ${s.secaoPedido}`} data-ativo={aba === "pedido"} aria-label="Seu pedido">
          <PedidoView dados={dados} irPara={irPara} escolherArquivo={escolherArquivo} enviandoArquivo={enviandoArquivo} avisar={avisar} />
        </section>

        <section className={`${s.secao} ${s.secaoConversa}`} data-ativo={aba === "conversa"} aria-label="Conversa com a equipe">
          <ConversaView conversa={conversa} setConversa={setConversa} documentos={documentos} escolherArquivo={escolherArquivo} enviandoArquivo={enviandoArquivo} avisar={avisar} visivel={conversaVisivel} />
        </section>

        <section className={`${s.secao} ${s.secaoDocumentos}`} data-ativo={aba === "documentos"} aria-label="Documentos">
          <DocumentosView documentos={documentos} escolherArquivo={escolherArquivo} enviandoArquivo={enviandoArquivo} avisar={avisar} />
        </section>
      </main>

      <nav className={s.barra} aria-label="Navegação da área do cliente">
        <button type="button" className={aba === "pedido" ? s.barraAtiva : ""} aria-current={aba === "pedido" ? "page" : undefined} onClick={() => irPara("pedido")}>
          <ListChecks size={20} aria-hidden="true" />
          <span>Pedido</span>
        </button>
        <button type="button" className={aba === "conversa" ? s.barraAtiva : ""} aria-current={aba === "conversa" ? "page" : undefined} onClick={() => irPara("conversa")}>
          <span className={s.barraIcone}>
            <MessageCircle size={20} aria-hidden="true" />
            {naoLidas > 0 && <em aria-label={`${naoLidas} nova${naoLidas > 1 ? "s" : ""}`}>{naoLidas > 9 ? "9+" : naoLidas}</em>}
          </span>
          <span>Conversa</span>
        </button>
        <button type="button" className={aba === "documentos" ? s.barraAtiva : ""} aria-current={aba === "documentos" ? "page" : undefined} onClick={() => irPara("documentos")}>
          <FolderOpen size={20} aria-hidden="true" />
          <span>Documentos</span>
        </button>
      </nav>

      {aviso && (
        <div className={s.aviso} role="status">
          <Check size={16} aria-hidden="true" />
          <span>{aviso}</span>
        </div>
      )}
    </div>
  );
}

/* ---------- Pedido ---------- */

const ETAPAS: { id: Pedido["etapa"]; titulo: string }[] = [
  { id: "contratado", titulo: "Pedido confirmado" },
  { id: "caso", titulo: "Você conta o caso" },
  { id: "andamento", titulo: "A equipe resolve" },
  { id: "concluido", titulo: "Concluído" },
];

function PedidoView({ dados, irPara, escolherArquivo, enviandoArquivo, avisar }: { dados: DadosArea; irPara: (a: Aba) => void; escolherArquivo: () => void; enviandoArquivo: boolean; avisar: (t: string) => void }) {
  const [atual, ...anteriores] = dados.pedidos;

  if (!atual) {
    return (
      <div className={s.cartao}>
        <h2 className={s.cartaoTitulo}>Você ainda não tem um pedido</h2>
        <p className={s.texto}>Conte o seu caso pelo WhatsApp: a análise é grátis e você vê o valor antes de pagar.</p>
        <div className={s.botoes}>
          <a className={s.botao} href={linkWhatsApp("Olá! Quero conversar sobre o meu caso.")} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={18} aria-hidden="true" />
            <span>Falar no WhatsApp</span>
          </a>
          <Link className={s.botaoClaro} href="/precos">Ver serviços e preços</Link>
        </div>
      </div>
    );
  }

  const indice = ETAPAS.findIndex((e) => e.id === atual.etapa);
  const cancelado = atual.status === "cancelado" || atual.status === "cancelled";
  const descricaoEtapa: Record<Pedido["etapa"], string> = {
    contratado: atual.contratadoEm ? `Pagamento confirmado em ${dataCurta(atual.contratadoEm)}.` : "Pagamento confirmado.",
    caso: dados.caso.enviado ? "Recebemos o seu relato." : "Conte o que aconteceu e mande o que tiver. O prazo começa daqui.",
    andamento: "Um contador com CRC cuida do seu caso.",
    concluido: atual.concluidoEm ? `Concluído em ${dataCurta(atual.concluidoEm)}. O resultado fica aqui.` : "O resultado fica aqui na sua área.",
  };

  return (
    <>
      <article className={s.pedido}>
        <div className={s.pedidoFaixa}>
          <span>Seu pedido</span>
          <h2>{atual.titulo}</h2>
          <small>Protocolo {atual.protocolo}</small>
        </div>
        <div className={s.pedidoCorpo}>
          <div className={s.statusLinha}>
            <span className={`${s.status} ${cancelado ? s.statusCancelado : atual.etapa === "concluido" ? s.statusOk : ""}`}>{atual.statusTexto}</span>
            {atual.previsao && atual.ativo && <span className={s.previsao}>previsão {dataCurta(atual.previsao)}</span>}
          </div>
          {!cancelado && (
            <ol className={s.etapas}>
              {ETAPAS.map((e, i) => {
                const feita = i < indice || atual.etapa === "concluido";
                const agora = i === indice && atual.etapa !== "concluido";
                return (
                  <li key={e.id} className={feita ? s.etapaFeita : agora ? s.etapaAgora : ""}>
                    <i aria-hidden="true">{feita ? <Check size={13} strokeWidth={3} /> : i + 1}</i>
                    <div>
                      <strong>{e.titulo}</strong>
                      {(feita || agora) && <span>{descricaoEtapa[e.id]}</span>}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </article>

      {atual.ativo && atual.etapa === "caso" && !dados.caso.enviado && <ContarCaso dados={dados} pedido={atual} avisar={avisar} />}

      {atual.status === "aguardando_documentos" && (
        <div className={`${s.cartao} ${s.cartaoAlerta}`}>
          <h3 className={s.cartaoTitulo}>Falta um documento seu</h3>
          <p className={s.texto}>A equipe explicou na conversa o que precisa. Mande por aqui, por foto ou PDF.</p>
          <div className={s.botoes}>
            <button type="button" className={s.botao} onClick={escolherArquivo} disabled={enviandoArquivo}>
              <Upload size={18} aria-hidden="true" />
              <span>{enviandoArquivo ? "Enviando…" : "Enviar documento"}</span>
            </button>
            <button type="button" className={s.botaoClaro} onClick={() => irPara("conversa")}>Ver a conversa</button>
          </div>
        </div>
      )}

      {atual.ativo && atual.precisaGovBr && <CofreGovBr clienteId={dados.cliente.id} avisar={avisar} />}

      {dados.resultados.length > 0 && <Resultados resultados={dados.resultados} avisar={avisar} />}

      {atual.ativo && (
        <button type="button" className={s.atalho} onClick={() => irPara("conversa")}>
          <MessageCircle size={18} aria-hidden="true" />
          <span>Ficou alguma dúvida? <b>Fale com a equipe</b></span>
        </button>
      )}

      {anteriores.length > 0 && (
        <div className={s.cartao}>
          <h3 className={s.cartaoTitulo}>Pedidos anteriores</h3>
          <ul className={s.lista}>
            {anteriores.map((p) => (
              <li key={p.chave}>
                <div>
                  <strong>{p.titulo}</strong>
                  <span>{p.protocolo}</span>
                </div>
                <em className={p.etapa === "concluido" ? s.statusOk : ""}>{p.statusTexto}</em>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function ContarCaso({ dados, pedido, avisar }: { dados: DadosArea; pedido: Pedido; avisar: (t: string) => void }) {
  const router = useRouter();
  const [texto, setTexto] = useState(dados.caso.descricao);
  const [endereco, setEndereco] = useState<Endereco>({ cep: "", endereco: "", numero: "", bairro: "", cidade: "", estado: "" });
  const [erro, setErro] = useState("");
  const [pendente, iniciar] = useTransition();

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    setErro("");
    if (texto.trim().length < 10) return setErro("Escreva em poucas linhas o que aconteceu.");
    iniciar(async () => {
      const r = await saveTriagem({
        assunto: dados.caso.assunto || pedido.titulo,
        descricao: texto.trim(),
        respostas: {},
        enviar: true,
        endereco: dados.cliente.enderecoCompleto ? undefined : endereco,
      });
      if (!r.ok) return setErro(r.message);
      avisar("Recebemos o seu caso. O prazo começou a contar.");
      router.refresh();
    });
  }

  return (
    <form className={`${s.cartao} ${s.cartaoAlerta}`} onSubmit={enviar}>
      <h3 className={s.cartaoTitulo}>Conte o seu caso</h3>
      <p className={s.texto}>Em poucas linhas, do seu jeito. Se já contou pelo WhatsApp, é só confirmar. Os documentos você manda depois, na aba Documentos.</p>
      <textarea className={s.campo} rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ex.: recebi uma carta da Receita sobre o imposto de renda de 2024…" />
      {!dados.cliente.enderecoCompleto && (
        <div className={s.endereco}>
          <EnderecoNota valor={endereco} onChange={setEndereco} />
        </div>
      )}
      {erro && <p className={s.erro} role="alert">{erro}</p>}
      <button type="submit" className={s.botao} disabled={pendente}>
        <span>{pendente ? "Enviando…" : "Enviar e começar"}</span>
      </button>
    </form>
  );
}

type EstadoCofre = { status: "empty" | "pending" | "viewed" | "deleted" | "expired"; expiresAt?: string | null };

function CofreGovBr({ clienteId, avisar }: { clienteId: string; avisar: (t: string) => void }) {
  const [estado, setEstado] = useState<EstadoCofre | null>(null);
  const [aberto, setAberto] = useState(false);
  const [senha, setSenha] = useState("");
  const [mostrar, setMostrar] = useState(false);
  const [autoriza, setAutoriza] = useState(false);
  const [erro, setErro] = useState("");
  const [pendente, iniciar] = useTransition();

  const chamar = useCallback(async (action: string, extra?: Record<string, unknown>) => {
    const r = await fetch("/api/clients/vault", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, clientId: clienteId, ...extra }) });
    const corpo = await r.json().catch(() => null);
    if (!r.ok) throw new Error(corpo?.error || "cofre");
    return corpo as EstadoCofre;
  }, [clienteId]);

  useEffect(() => {
    chamar("status").then(setEstado).catch(() => setEstado(null));
  }, [chamar]);

  if (!estado) return null;

  if (estado.status === "viewed") {
    return (
      <div className={s.faixaOk}>
        <ShieldCheck size={18} aria-hidden="true" />
        <p>A equipe já usou o acesso ao gov.br. Se quiser, troque a senha no gov.br quando o pedido terminar.</p>
      </div>
    );
  }

  if (estado.status === "pending") {
    return (
      <div className={s.faixaOk}>
        <ShieldCheck size={18} aria-hidden="true" />
        <p>
          Acesso ao gov.br guardado com segurança
          {estado.expiresAt ? ` até ${new Date(estado.expiresAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : ""}. Ele é apagado depois do uso.
        </p>
        <button
          type="button"
          onClick={() => {
            if (!window.confirm("Apagar agora a senha guardada?")) return;
            iniciar(async () => {
              try {
                setEstado(await chamar("delete"));
                avisar("Senha apagada.");
              } catch {
                avisar("Não foi possível apagar agora.");
              }
            });
          }}
        >
          Apagar
        </button>
      </div>
    );
  }

  function guardar() {
    setErro("");
    if (senha.length < 6) return setErro("Digite a senha completa do gov.br.");
    if (!autoriza) return setErro("Marque a autorização para a equipe usar a senha neste pedido.");
    iniciar(async () => {
      try {
        setEstado(await chamar("store", { password: senha, ttlHours: 72, authorized: true }));
        setSenha("");
        setAutoriza(false);
        setAberto(false);
        avisar("Senha do gov.br guardada com segurança.");
      } catch {
        setErro("Não foi possível guardar agora. Tente de novo em instantes.");
      }
    });
  }

  return (
    <div className={s.cartao}>
      <div className={s.cartaoCabeca}>
        <span className={s.icone}><KeyRound size={18} aria-hidden="true" /></span>
        <div>
          <h3 className={s.cartaoTitulo}>Acesso ao gov.br</h3>
          <p className={s.texto}>Para resolver na Receita, a equipe entra no gov.br em seu nome. Nunca pelo chat: só por aqui, no cofre.</p>
        </div>
      </div>
      <ul className={s.garantias}>
        <li>usada só neste pedido, pelo contador responsável;</li>
        <li>guardada com criptografia e apagada sozinha em até 3 dias;</li>
        <li>se o gov.br pedir código no celular, avise na conversa.</li>
      </ul>
      {!aberto ? (
        <button type="button" className={s.botao} onClick={() => setAberto(true)}>
          <ShieldCheck size={18} aria-hidden="true" />
          <span>Guardar a senha com segurança</span>
        </button>
      ) : (
        <div className={s.formCofre}>
          <label htmlFor="cofre-senha">Senha do gov.br</label>
          <div className={s.campoSenha}>
            <input id="cofre-senha" className={s.campo} type={mostrar ? "text" : "password"} value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="off" placeholder="A mesma que você usa no gov.br" disabled={pendente} />
            <button type="button" onClick={() => setMostrar(!mostrar)} aria-label={mostrar ? "Ocultar senha" : "Mostrar senha"}>
              {mostrar ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <label className={s.marcar}>
            <input type="checkbox" checked={autoriza} onChange={(e) => setAutoriza(e.target.checked)} disabled={pendente} />
            <span>Autorizo a equipe a usar esta senha somente neste pedido.</span>
          </label>
          {erro && <p className={s.erro} role="alert">{erro}</p>}
          <button type="button" className={s.botao} disabled={pendente || !senha} onClick={guardar}>
            <span>{pendente ? "Guardando…" : "Guardar"}</span>
          </button>
        </div>
      )}
    </div>
  );
}

function Resultados({ resultados, avisar }: { resultados: ResultadoArea[]; avisar: (t: string) => void }) {
  return (
    <div className={s.cartao}>
      <h3 className={s.cartaoTitulo}>Resultado</h3>
      <ul className={s.lista}>
        {resultados.map((r) => (
          <li key={r.id}>
            <div>
              <strong>{r.titulo}</strong>
              <span>{r.entregueEm ? `entregue em ${dataCurta(r.entregueEm)}` : dataCurta(r.createdAt)}</span>
              {r.proximoPasso && <p className={s.proximo}>Próximo passo: {r.proximoPasso}</p>}
            </div>
            <button
              type="button"
              className={s.baixar}
              aria-label={`Baixar ${r.titulo}`}
              onClick={() => (r.documentoId ? void abrirDocumento(r.documentoId, avisar) : void baixarRelatorioPdf(r.pdf))}
            >
              <Download size={17} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Conversa ---------- */

function ConversaView({ conversa, setConversa, documentos, escolherArquivo, enviandoArquivo, avisar, visivel }: {
  conversa: ItemConversa[];
  setConversa: (f: (i: ItemConversa[]) => ItemConversa[]) => void;
  documentos: DocumentoArea[];
  escolherArquivo: () => void;
  enviandoArquivo: boolean;
  avisar: (t: string) => void;
  visivel: boolean;
}) {
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const fimRef = useRef<HTMLDivElement>(null);
  const listaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!visivel) return;
    // No computador a lista rola por dentro; no celular, rola a página.
    const rolar = () => {
      const lista = listaRef.current;
      if (window.matchMedia("(min-width: 960px)").matches) {
        if (lista) lista.scrollTop = lista.scrollHeight;
      } else {
        window.scrollTo({ top: document.documentElement.scrollHeight });
      }
    };
    rolar();
    const t1 = window.setTimeout(rolar, 120);
    const t2 = window.setTimeout(rolar, 500);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [visivel, conversa.length]);

  async function enviar(evento?: FormEvent) {
    evento?.preventDefault();
    const conteudo = texto.trim();
    if (!conteudo || enviando) return;
    setEnviando(true);
    const r = await sendPortalMessage(conteudo);
    setEnviando(false);
    if (!r.ok) return avisar(r.message);
    setTexto("");
    const item: ItemConversa = { id: `chat-${r.data.id}`, origem: "chat", autor: "cliente", texto: r.data.text || conteudo, titulo: null, tipo: "text", docNome: null, quando: r.data.createdAt || new Date().toISOString(), lida: false };
    setConversa((itens) => (itens.some((i) => i.id === item.id) ? itens : [...itens, item]));
  }

  return (
    <div className={s.conversa}>
      <div className={s.conversaTopo}>
        <h2>Conversa com a equipe</h2>
        <p>Fica tudo registrado no seu pedido. Respondemos em até 1 dia útil.</p>
        <a className={s.whats} href={linkWhatsApp("Olá! Sou cliente da Olá, Contador e quero falar sobre o meu pedido.")} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={16} aria-hidden="true" />
          <span>Prefere o WhatsApp? <b>{HEXX_WHATSAPP_VISIVEL}</b></span>
        </a>
      </div>

      <div className={s.mensagens} ref={listaRef} aria-live="polite">
        {conversa.length === 0 && <p className={s.vazio}>Ainda não há mensagens. Escreva sua dúvida abaixo e a equipe responde por aqui.</p>}
        {conversa.map((m, i) => {
          const novoDia = i === 0 || dia(conversa[i - 1].quando) !== dia(m.quando);
          const doc = m.tipo === "document" && m.docNome ? documentos.find((d) => d.nome === m.docNome) : undefined;
          return (
            <Fragment key={m.id}>
              {novoDia && <div className={s.dia}><span>{dia(m.quando)}</span></div>}
              {m.autor === "sistema" ? (
                <p className={s.nota}>{m.texto}</p>
              ) : (
                <div className={`${s.bolha} ${m.autor === "cliente" ? s.bolhaMinha : s.bolhaEquipe}`}>
                  {m.autor === "equipe" && <strong className={s.quem}>Equipe Olá, Contador</strong>}
                  {m.titulo && <strong className={s.assunto}>{m.titulo}</strong>}
                  {m.tipo === "document" ? (
                    <button type="button" className={s.bolhaDoc} disabled={!doc} onClick={() => doc && void abrirDocumento(doc.id, avisar)}>
                      <FileText size={18} aria-hidden="true" />
                      <span>{m.docNome}</span>
                    </button>
                  ) : m.tipo === "audio" ? (
                    <p>Mensagem de áudio</p>
                  ) : (
                    <p>{m.texto}</p>
                  )}
                  <time dateTime={m.quando}>{hora(m.quando)}</time>
                </div>
              )}
            </Fragment>
          );
        })}
        <div ref={fimRef} />
      </div>

      <form className={s.escrever} onSubmit={enviar}>
        <button type="button" className={s.anexar} onClick={escolherArquivo} disabled={enviandoArquivo} aria-label="Enviar documento">
          <Paperclip size={19} aria-hidden="true" />
        </button>
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(min-width: 960px)").matches) {
              e.preventDefault();
              void enviar();
            }
          }}
          rows={1}
          placeholder={enviandoArquivo ? "Enviando documento…" : "Escreva sua mensagem"}
          aria-label="Mensagem"
          maxLength={4000}
        />
        <button type="submit" className={s.mandar} disabled={!texto.trim() || enviando} aria-label="Enviar mensagem">
          <ArrowUp size={19} aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}

/* ---------- Documentos ---------- */

function DocumentosView({ documentos, escolherArquivo, enviandoArquivo, avisar }: { documentos: DocumentoArea[]; escolherArquivo: () => void; enviandoArquivo: boolean; avisar: (t: string) => void }) {
  const daEquipe = documentos.filter((d) => !d.meu);
  const meus = documentos.filter((d) => d.meu);

  const lista = (itens: DocumentoArea[]) => (
    <ul className={s.lista}>
      {itens.map((d) => (
        <li key={d.id}>
          <span className={s.iconeDoc} aria-hidden="true"><FileText size={17} /></span>
          <div>
            <strong>{d.nome}</strong>
            <span>{[dataCurta(d.quando), tamanho(d.tamanho)].filter(Boolean).join(" · ")}</span>
          </div>
          <button type="button" className={s.baixar} aria-label={`Abrir ${d.nome}`} onClick={() => void abrirDocumento(d.id, avisar)}>
            <Download size={17} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <div className={s.cartao}>
      <h2 className={s.cartaoTitulo}>Documentos</h2>
      <p className={s.texto}>Tudo o que você manda por aqui chega à equipe e fica registrado na conversa.</p>
      <button type="button" className={s.enviarDoc} onClick={escolherArquivo} disabled={enviandoArquivo}>
        <span className={s.enviarDocIcone}><Upload size={20} aria-hidden="true" /></span>
        <span>
          <b>{enviandoArquivo ? "Enviando…" : "Enviar documento"}</b>
          <small>foto ou PDF, até 10 MB</small>
        </span>
      </button>

      {daEquipe.length > 0 && (
        <>
          <h3 className={s.subtitulo}>Da equipe para você</h3>
          {lista(daEquipe)}
        </>
      )}
      <h3 className={s.subtitulo}>Enviados por você</h3>
      {meus.length ? lista(meus) : <p className={s.vazio}>Nenhum documento enviado ainda.</p>}
    </div>
  );
}
