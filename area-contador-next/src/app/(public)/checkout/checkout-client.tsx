"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input } from "@/components/ui/primitives";
import { Building2, CalendarClock, Camera, CheckCircle2, ClipboardList, Mail, MessageCircle, ShieldCheck, Undo2 } from "lucide-react";
import { InstalarApp } from "@/components/instalar-app";
import { WhatsAppHexx } from "@/components/whatsapp-hexx";
import { HEXX_WHATSAPP_VISIVEL } from "@/lib/contato";
import { DuvidaChamada } from "@/components/duvida-chamada";
import { OQueCobre } from "@/components/o-que-cobre";
import { sugerirEmail } from "@/lib/emailSugestao";
import { CONVERSA_ID } from "@/lib/conversa";
import { MAX_PARCELAS, sobraPagavel, valorFinalCents } from "@/lib/preco";
import { TopoEscuro, visual as v } from "../blocos";
import f from "../funil.module.css";
import { SiteHeader, SiteFooter, useFunilSessao, registrarEventoFunil } from "@/components/site-shell";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import { validarCpfCnpj } from "@/lib/documento";
import type { PedidoDoCheckout } from "@/lib/pedidoDoServico";

const CHAVE = "oc_agendamento";
const CHAVE_CREDITO = "oc_credito_codigo";
const CHAVE_RASCUNHO = "oc_checkout_rascunho";

type Pedido = PedidoDoCheckout;

function money(cents: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}

function labelDia(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" });
}

function mascaraDocumento(v: string): string {
  const d = v.replace(/\D/g, "").slice(0, 14);
  if (d.length <= 11) return d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  return d.replace(/(\d{2})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1/$2").replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}
function mascaraTelefone(v: string): string {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 10) return d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{4})(\d{1,4})$/, "$1-$2");
  return d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{5})(\d{1,4})$/, "$1-$2");
}
function mascaraCep(v: string): string {
  return v.replace(/\D/g, "").slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2");
}
function mascaraCartao(v: string): string {
  return v.replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ");
}
function mascaraValidade(v: string): string {
  const d = v.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

const ERROS: Record<string, string> = {
  cpf_cnpj_invalido: "CPF/CNPJ inválido — confira os números digitados.",
  invalid_params: "Preencha nome, e-mail, WhatsApp e CPF/CNPJ para continuar.",
  asaas_not_configured: "Os pagamentos estão indisponíveis por instantes. Tente de novo em alguns minutos.",
  horario_indisponivel: "Esse horário acabou de ser reservado ou não está mais livre. Volte e escolha outro.",
  servico_not_found: "Esse atendimento ficou indisponível. Volte e escolha outro.",
  credito_not_found: "Código não encontrado.",
  credito_expirado: "Este código venceu.",
  codigo_em_uso: "Este código está reservado em outro pagamento em aberto. Fale com a gente pelo WhatsApp.",
  codigo_abaixo_minimo: "Com este código o valor ficaria abaixo do mínimo para pagamento. Fale com a gente pelo WhatsApp.",
  credito_indisponivel: "Este código já foi usado ou cancelado.",
  credito_insuficiente: "O valor do crédito não cobre esse atendimento.",
  muitas_tentativas: "Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.",
  cartao_recusado: "Cartão recusado pela operadora. Confira os dados ou tente outro cartão.",
};

export function CheckoutClient({ pedidoDoLink = null }: { pedidoDoLink?: PedidoDoCheckout | null }) {
  const router = useRouter();
  const sessaoRef = useFunilSessao();
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [etapa, setEtapa] = useState<1 | 2>(1);
  const [alerta, setAlerta] = useState("");
  const [enviando, setEnviando] = useState(false);

  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [cep, setCep] = useState("");
  const [endereco, setEndereco] = useState("");
  const [numero, setNumero] = useState("");
  const [bairro, setBairro] = useState("");
  const [cidade, setCidade] = useState("");
  const [uf, setUf] = useState("");
  const [metodo, setMetodo] = useState<"pix" | "cartao">("pix");
  const [aceite, setAceite] = useState(false);
  const [cepStatus, setCepStatus] = useState("");
  const [cnpjStatus, setCnpjStatus] = useState("");

  // Checkout transparente de cartão — só liga quando o toggle em
  // Configurações > Integrações estiver ativo (a Asaas precisa ter liberado
  // a função pra conta). Enquanto estiver false, tudo continua exatamente
  // como era: cartão via invoiceUrl da Asaas.
  const [cartaoTransparente, setCartaoTransparente] = useState(false);
  const [ccNumero, setCcNumero] = useState("");
  const [ccNome, setCcNome] = useState("");
  const [ccValidade, setCcValidade] = useState("");
  const [ccCvv, setCcCvv] = useState("");
  const [parcelas, setParcelas] = useState(1);

  const [creditoAberto, setCreditoAberto] = useState(false);
  const [creditoCodigo, setCreditoCodigo] = useState("");
  const [creditoAplicado, setCreditoAplicado] = useState<{ codigo: string; valorCents: number } | null>(null);
  const [creditoFeedback, setCreditoFeedback] = useState("");

  const [pagamento, setPagamento] = useState<{ cobrancaId: number; pollToken: string; pixImage?: string; pixPayload?: string; invoiceUrl?: string; metodoPagamento: string; valor: number } | null>(null);
  const [pronto, setPronto] = useState<{ pago: boolean; email: string; tokenHash: string | null } | null>(null);
  const [entrando, setEntrando] = useState(false);
  const [prefereDepois, setPrefereDepois] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const buscaCepSeq = useRef(0);
  const buscaCnpjSeq = useRef(0);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let salvo: Pedido | null = pedidoDoLink;
    try {
      // O link do serviço vale mais que um pedido antigo desta aba.
      if (pedidoDoLink) sessionStorage.setItem(CHAVE, JSON.stringify(pedidoDoLink));
      else salvo = JSON.parse(sessionStorage.getItem(CHAVE) || "null");
    } catch {
      salvo = pedidoDoLink;
    }
    if (!salvo || !salvo.servicoId || (salvo.modalidade !== "sem_agendamento" && (!salvo.dia || !salvo.hora))) {
      router.replace("/agendar");
      return;
    }
    setPedido(salvo);
    void registrarEventoFunil(sessaoRef, "checkout_iniciado", { origem: "checkout", servicoId: salvo.servicoId });

    try {
      const rascunho = JSON.parse(localStorage.getItem(CHAVE_RASCUNHO) || "null");
      if (rascunho?.salvoEm && Date.now() - rascunho.salvoEm < 2 * 60 * 60 * 1000 && rascunho.dados) {
        const d = rascunho.dados;
        setNome(d.nome || "");
        setCpf(d.cpf || "");
        setEmail(d.email || "");
        setTelefone(d.telefone || "");
        setCep(d.cep || "");
        setEndereco(d.endereco || "");
        setNumero(d.numero || "");
        setBairro(d.bairro || "");
        setCidade(d.cidade || "");
        setUf(d.uf || "");
      } else {
        localStorage.removeItem(CHAVE_RASCUNHO);
      }
    } catch {
      /* ignore */
    }
    const cod = sessionStorage.getItem(CHAVE_CREDITO);
    if (cod) {
      setCreditoAberto(true);
      setCreditoCodigo(cod);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetch("/api/checkout/config")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { cartaoTransparente?: boolean } | null) => setCartaoTransparente(Boolean(d?.cartaoTransparente)))
      .catch(() => setCartaoTransparente(false));
  }, []);

  function salvarRascunho(campos: Record<string, string>) {
    try {
      const atual = JSON.parse(localStorage.getItem(CHAVE_RASCUNHO) || "null")?.dados || {};
      localStorage.setItem(CHAVE_RASCUNHO, JSON.stringify({ salvoEm: Date.now(), dados: { ...atual, ...campos } }));
    } catch {
      /* ignore */
    }
  }

  async function buscarEnderecoPorCep(valor: string) {
    const digitos = valor.replace(/\D/g, "");
    if (digitos.length !== 8) {
      setCepStatus("");
      return;
    }
    const minhaVez = ++buscaCepSeq.current;
    setCepStatus("Buscando endereço…");
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digitos}/json/`);
      const data = await res.json();
      if (minhaVez !== buscaCepSeq.current) return;
      if (!res.ok || data.erro) {
        setCepStatus("CEP não encontrado — preencha manualmente.");
        return;
      }
      if (data.logradouro) setEndereco(data.logradouro);
      if (data.bairro) setBairro(data.bairro);
      if (data.localidade) setCidade(data.localidade);
      if (data.uf) setUf(data.uf);
      setCepStatus("");
    } catch {
      if (minhaVez === buscaCepSeq.current) setCepStatus("Não consegui buscar o CEP agora — preencha manualmente.");
    }
  }

  async function buscarDadosPorCnpj(valor: string) {
    const digitos = valor.replace(/\D/g, "");
    if (digitos.length !== 14) {
      setCnpjStatus("");
      return;
    }
    const minhaVez = ++buscaCnpjSeq.current;
    setCnpjStatus("Buscando dados do CNPJ…");
    try {
      const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${digitos}`);
      if (minhaVez !== buscaCnpjSeq.current) return;
      if (!res.ok) {
        setCnpjStatus("CNPJ não encontrado — preencha manualmente.");
        return;
      }
      const data = await res.json();
      if (minhaVez !== buscaCnpjSeq.current) return;
      setNome((atual) => atual.trim() || data.razao_social || data.nome_fantasia || "");
      setEmail((atual) => atual.trim() || data.email || "");
      if (data.ddd_telefone_1) setTelefone((atual) => atual.trim() || mascaraTelefone(data.ddd_telefone_1));
      if (data.cep) setCep(mascaraCep(String(data.cep)));
      if (data.logradouro) {
        const tipo = data.descricao_tipo_de_logradouro ? `${data.descricao_tipo_de_logradouro} ` : "";
        setEndereco((tipo + data.logradouro).trim());
      }
      if (data.numero) setNumero(data.numero);
      if (data.bairro) setBairro(data.bairro);
      if (data.municipio) setCidade(data.municipio);
      if (data.uf) setUf(data.uf);
      setCnpjStatus(!data.logradouro || !data.numero ? "Encontrei parte do endereço — complete o que faltar." : "");
    } catch {
      if (minhaVez === buscaCnpjSeq.current) setCnpjStatus("Não consegui buscar o CNPJ agora — preencha manualmente.");
    }
  }

  function problemaIdentidade(): string {
    if (nome.trim().length < 3 || !nome.trim().includes(" ")) return "Escreva seu nome completo, com sobrenome.";
    if (!validarCpfCnpj(cpf).valido) return "Confira o CPF ou CNPJ: o número não é válido.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return "Confira o e-mail.";
    if (telefone.replace(/\D/g, "").length < 10) return "Informe o WhatsApp com DDD.";
    return "";
  }

  function usaCartaoTransparente(): boolean {
    return cartaoTransparente && metodo === "cartao" && !coberto;
  }

  function validarTudo(): boolean {
    if (problemaIdentidade()) return false;
    if (usaCartaoTransparente()) {
      // O cartão direto exige CEP e número do titular.
      if (cep.replace(/\D/g, "").length !== 8 || !numero.trim()) return false;
      const [mm, aa] = ccValidade.split("/");
      if (ccNumero.replace(/\D/g, "").length < 13) return false;
      if (!ccNome.trim()) return false;
      if (!mm || mm.length !== 2 || !aa || aa.length !== 2) return false;
      if (ccCvv.length < 3) return false;
    }
    return true;
  }

  async function aplicarCredito() {
    const codigo = creditoCodigo.trim().toUpperCase();
    if (!codigo || !pedido) return;
    setCreditoFeedback("Verificando…");
    try {
      const res = await fetch(`/api/checkout/credit?codigo=${encodeURIComponent(codigo)}`);
      const data = await res.json();
      if (!res.ok || !data.valido) {
        setCreditoAplicado(null);
        setCreditoFeedback(ERROS[data.error] || "Código inválido. Confira e tente de novo.");
        return;
      }
      if (data.valorCents < pedido.precoCents && !sobraPagavel(pedido.precoCents, data.valorCents)) {
        setCreditoAplicado(null);
        setCreditoFeedback(ERROS.codigo_abaixo_minimo);
        return;
      }
      setCreditoAplicado({ codigo, valorCents: data.valorCents });
      setCreditoFeedback(data.valorCents >= pedido.precoCents ? "Código aplicado: o atendimento está todo coberto." : `Código aplicado: ${money(data.valorCents)} de desconto.`);
    } catch {
      setCreditoAplicado(null);
      setCreditoFeedback("Falha de conexão ao verificar o código.");
    }
  }

  // Pagamento confirmado: sempre mostra a tela de "vamos começar agora?" em
  // vez de logar em silêncio — a pessoa decide se quer entrar na hora ou
  // preferir o link por e-mail depois. O token do login automático (se veio)
  // fica guardado pra usar só quando ela escolher "iniciar agora".
  async function finalizarComLoginAutomatico(emailDoPedido: string, autoLogin: { tokenHash: string } | null, pago: boolean) {
    if (typeof window !== "undefined" && typeof window.gtag === "function") {
      try {
        window.gtag("event", "purchase", {
          transaction_id: pedido?.servicoId ? `${pedido.servicoId}_${Date.now()}` : undefined,
          value: pedido ? (pedido.precoCents / 100) : undefined,
          currency: "BRL",
          items: [{ item_name: pedido?.servicoNome || "Atendimento Contábil" }],
        });
      } catch {
        /* ignore */
      }
    }
    setPronto({ pago, email: emailDoPedido, tokenHash: autoLogin?.tokenHash || null });
  }

  async function iniciarAgora() {
    if (!pronto) return;
    setEntrando(true);
    try {
      if (pronto.tokenHash) {
        const supabase = createBrowserClient();
        if (supabase) {
          const { data } = await supabase.auth.getSession();
          const outraPessoaLogada = data.session?.user?.email && data.session.user.email !== pronto.email;
          if (!outraPessoaLogada) {
            const { error } = await supabase.auth.verifyOtp({ token_hash: pronto.tokenHash, type: "magiclink" });
            if (!error) {
              router.push("/portal");
              return;
            }
          }
        }
      }
      router.push("/login");
    } finally {
      setEntrando(false);
    }
  }

  function iniciarPolling(cobrancaId: number, pollToken: string, emailDoPedido: string) {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/checkout/status?cobrancaId=${cobrancaId}&pollToken=${encodeURIComponent(pollToken)}`);
        if (!res.ok) return;
        const st = await res.json();
        if (st.status === "paid") {
          if (pollRef.current) clearInterval(pollRef.current);
          setPagamento(null);
          void finalizarComLoginAutomatico(emailDoPedido, st.autoLogin, true);
        }
      } catch {
        /* segue tentando */
      }
    }, 4000);
  }

  useEffect(() => () => {
    if (pollRef.current) clearInterval(pollRef.current);
  }, []);

  async function enviar() {
    setAlerta("");
    if (!validarTudo()) {
      setAlerta(problemaIdentidade() || "Confira os dados do cartão, o CEP e o número.");
      return;
    }
    if (!aceite) {
      setAlerta("Para continuar, é preciso aceitar os Termos de Uso e a Política de Privacidade.");
      return;
    }
    if (!pedido) return;

    setEnviando(true);
    const payloadBase = {
      name: nome.trim(),
      cpfCnpj: cpf.trim(),
      email: email.trim(),
      phone: telefone.trim(),
      cep: cep.trim() || null,
      endereco: endereco.trim() || null,
      numero: numero.trim() || null,
      bairro: bairro.trim() || null,
      cidade: cidade.trim() || null,
      estado: uf.trim().toUpperCase() || null,
      servicoId: pedido.servicoId,
      slug: pedido.slug || undefined,
      assunto: pedido.assuntoId || null,
      summary: pedido.assuntoTitulo || null,
      date: pedido.dia,
      time: pedido.hora,
      modalidade: pedido.modalidade,
    };

    try {
      if (creditoAplicado && creditoAplicado.valorCents >= pedido.precoCents) {
        const res = await fetch("/api/checkout/redeem", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...payloadBase, codigo: creditoAplicado.codigo }),
        });
        const data = await res.json();
        if (!res.ok) {
          setAlerta(ERROS[data.error] || "Não consegui concluir agora. Tente novamente.");
          setEnviando(false);
          return;
        }
        localStorage.removeItem(CHAVE_RASCUNHO);
        sessionStorage.removeItem(CHAVE);
        sessionStorage.removeItem(CHAVE_CREDITO);
        void finalizarComLoginAutomatico(payloadBase.email, data.autoLogin, false);
        return;
      }

      const transparente = usaCartaoTransparente();
      const [ccMes, ccAno] = ccValidade.split("/");
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payloadBase,
          metodoPagamento: metodo,
          codigo: creditoAplicado?.codigo,
          installmentCount: metodo === "cartao" && parcelas > 1 ? parcelas : undefined,
          ...(transparente
            ? {
                creditCard: { holderName: ccNome.trim(), number: ccNumero.replace(/\D/g, ""), expiryMonth: ccMes, expiryYear: `20${ccAno}`, ccv: ccCvv },
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAlerta(data.contatoAnotado ? "Não conseguimos gerar o pagamento agora. Já anotamos o seu contato e vamos chamar você no WhatsApp para resolver." : data.error === "cartao_recusado" && data.detail ? `${ERROS.cartao_recusado} (${data.detail})` : ERROS[data.error] || "Não consegui concluir agora. Tente novamente.");
        setEnviando(false);
        return;
      }
      localStorage.removeItem(CHAVE_RASCUNHO);
      sessionStorage.removeItem(CHAVE);
      sessionStorage.removeItem(CHAVE_CREDITO);
      // Checkout transparente autoriza na hora — sem invoiceUrl, sem
      // polling, direto pra tela de "vamos começar agora?".
      if (data.status === "paid") {
        void finalizarComLoginAutomatico(payloadBase.email, data.autoLogin, true);
        return;
      }
      if (typeof window !== "undefined" && typeof window.gtag === "function") {
        try {
          window.gtag("event", "generate_lead", {
            value: data.valor,
            currency: "BRL",
            transaction_id: data.cobrancaId,
          });
        } catch {
          /* ignore */
        }
      }
      setPagamento({ cobrancaId: data.cobrancaId, pollToken: data.pollToken, pixImage: data.pixImage, pixPayload: data.pixPayload, invoiceUrl: data.invoiceUrl, metodoPagamento: data.metodoPagamento, valor: data.valor });
      iniciarPolling(data.cobrancaId, data.pollToken, payloadBase.email);
    } catch {
      setAlerta("Falha de conexão. Confira sua internet e tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  if (!pedido) return null;

  const coberto = !!(creditoAplicado && creditoAplicado.valorCents >= pedido.precoCents);
  const descontoCodigo = creditoAplicado && !coberto ? creditoAplicado.valorCents : 0;
  const totalPix = valorFinalCents(pedido.precoCents, descontoCodigo, true);
  const totalCartao = valorFinalCents(pedido.precoCents, descontoCodigo, false);
  const totalEscolhido = metodo === "pix" ? totalPix : totalCartao;
  const ehConversa = pedido.servicoId === CONVERSA_ID;
  const opcoesParcelas = Array.from({ length: MAX_PARCELAS }, (_, i) => i + 1);

  if (pronto) {
    const primeiroNome = nome.trim().split(/\s+/)[0] || "";
    const passos = pedido.modalidade === "sem_agendamento"
      ? [
          { Icon: ClipboardList, titulo: "Conte o que aconteceu", texto: "Responda uma triagem rápida e informe o endereço para a nota fiscal. O rascunho fica salvo sozinho." },
          { Icon: Camera, titulo: "Envie os documentos", texto: "Direto pelo celular, tirando foto ou anexando arquivo. Só o que você já tiver em mãos." },
          { Icon: Mail, titulo: "Acompanhe o andamento", texto: "Avisamos por e-mail e pela sua área assim que houver qualquer novidade no seu caso." },
        ]
      : [
          { Icon: ClipboardList, titulo: "Conte o que aconteceu", texto: "Responda uma triagem rápida e informe o endereço para a nota fiscal, antes da conversa." },
          { Icon: CalendarClock, titulo: `${labelDia(pedido.dia!)} às ${pedido.hora}`, texto: "No horário marcado, o chat da sua área abre sozinho — sem link de vídeo, sem instalar nada." },
          { Icon: MessageCircle, titulo: "Converse com o contador", texto: "Tudo fica registrado na sua área: histórico, orientações e o relatório final." },
        ];

    return (
      <>
        <SiteHeader />
        <div className={`${v.pagina} ${f.pagina} ${f.semTopo}`}>
        <main className="public-shell">
          <div className="public-bloco public-pronto">
            <div className="public-ok-selo">
              <CheckCircle2 size={30} strokeWidth={2.2} />
            </div>
            <span className="public-pronto-eyebrow">{pronto.pago ? "Pagamento confirmado" : "Atendimento confirmado"}</span>
            <h2>{primeiroNome ? `Prontinho, ${primeiroNome}!` : "Prontinho!"}</h2>
            <p className="public-pronto-lead">
              {pedido.modalidade === "sem_agendamento" ? (
                <>Seu <b>pedido</b> foi recebido. A partir de agora, é com a gente — e você acompanha cada passo pela sua área.</>
              ) : (
                <>Seu atendimento está marcado para <b>{labelDia(pedido.dia!)} às {pedido.hora}</b>. Guarde esse horário — ele é só seu.</>
              )}
            </p>

            <div className="public-pronto-passos">
              <span className="public-pronto-passos-titulo">O que vem a seguir</span>
              <ol className="public-passos-lista">
                {passos.map((passo) => (
                  <li key={passo.titulo} className="public-passo-item">
                    <div className="public-passo-numero">
                      <passo.Icon size={13} strokeWidth={2.4} />
                    </div>
                    <div className="public-passo-texto">
                      <strong>{passo.titulo}</strong>
                      <p>{passo.texto}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <p className="public-ajuda">
              Precisou falar com a gente? Nosso WhatsApp é o da Hexx:{" "}
              <WhatsAppHexx variante="texto" className="public-link-inline" mensagem="Olá! Acabei de contratar um atendimento na Olá, Contador.">
                {HEXX_WHATSAPP_VISIVEL}
              </WhatsAppHexx>
            </p>

            {!prefereDepois ? (
              <>
                <p className="public-ajuda public-pronto-cta-ajuda">Vamos começar agora? Você entra direto, sem precisar de senha — lá dentro tem um passo rápido pra criar uma senha e facilitar sua próxima entrada.</p>
                <Button className="public-btn-full" disabled={entrando} onClick={() => void iniciarAgora()}>
                  {entrando ? "Entrando…" : "Sim, iniciar atendimento agora"}
                </Button>
                <button type="button" className="public-link-credito" onClick={() => setPrefereDepois(true)}>
                  Prefiro fazer depois
                </button>
                <InstalarApp className="public-btn-instalar" rotulo="Instalar o app para acompanhar" />
              </>
            ) : (
              <div className="public-pronto-depois">
                <Mail size={18} />
                <p className="public-ajuda">
                  Sem problema — mandamos um e-mail para <b>{pronto.email}</b> com o link de acesso. É só clicar nele quando quiser começar.
                </p>
              </div>
            )}
          </div>
        </main>
        </div>
        <SiteFooter enxuto />
      </>
    );
  }

  if (pagamento) {
    return (
      <>
        <SiteHeader />
        <div className={`${v.pagina} ${f.pagina} ${f.semTopo}`}>
        <main className="public-shell">
          <div className="public-bloco public-pagamento">
            <h2>{pagamento.metodoPagamento === "cartao" ? "Pague com cartão para confirmar" : "Pague com Pix para confirmar"}</h2>
            <p className="public-ajuda">
              {money(Math.round(pagamento.valor * 100))} — {ehConversa ? pedido.servicoNome : `plano ${pedido.servicoNome}`}, {pedido.modalidade === "sem_agendamento" ? "sem horário marcado" : `${labelDia(pedido.dia!)} às ${pedido.hora}`}.
            </p>
            <p className="public-ajuda">
              Quem recebe é a <b>HEXX SERVIÇOS DIGITAIS LTDA</b>, empresa responsável pela Olá, Contador.
            </p>
            {pagamento.metodoPagamento === "cartao" ? (
              <>
                <a className="public-btn-full" href={pagamento.invoiceUrl} target="_blank" rel="noopener noreferrer">
                  Abrir pagamento seguro
                </a>
                <p className="public-ajuda">Clique acima para abrir a página segura da Asaas em outra aba e inserir os dados do cartão. Depois de pagar, volte pra esta aba — a confirmação aparece sozinha aqui.</p>
              </>
            ) : (
              <>
                {pagamento.pixImage && <img className="public-qr" src={`data:image/png;base64,${pagamento.pixImage}`} alt="QR code do Pix" />}
                <p className="public-ajuda">Ou copie o código e cole no app do seu banco:</p>
                <div className="public-pix-copia">
                  <Input readOnly value={pagamento.pixPayload || ""} aria-label="Código Pix copia e cola" />
                  <Button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(pagamento.pixPayload || "");
                        setCopiado(true);
                        setTimeout(() => setCopiado(false), 2000);
                      } catch {
                        /* ignore */
                      }
                    }}
                  >
                    {copiado ? "Copiado!" : "Copiar"}
                  </Button>
                </div>
              </>
            )}
            <p className="public-status-pag">Aguardando a confirmação do pagamento…</p>
            <DuvidaChamada contexto={`Aguardando pagamento: ${pedido.servicoNome}. ${pedido.assuntoTitulo}`} nomeInicial={nome} telefoneInicial={telefone} />
            <p className="public-note">Pode deixar esta tela aberta — ela confirma sozinha assim que o pagamento cair.</p>
          </div>
        </main>
        </div>
        <SiteFooter enxuto />
      </>
    );
  }

  return (
    <>
      <SiteHeader />
      <div className={`${v.pagina} ${f.pagina}`}>
      <TopoEscuro
        selo={etapa === 1 ? "Passo 1 de 2 · Seus dados" : "Passo 2 de 2 · Pagamento"}
        titulo={etapa === 1 ? <>Quase lá, <em>só seus dados</em></> : <>Agora é só <em>pagar</em></>}
        sub={etapa === 1 ? "Com eles criamos seu acesso." : "A confirmação é automática, na mesma hora."}
      />
      <main className="public-shell">
        <div className="public-resumo">
          <div className="public-resumo-topo">
            <span>Seu atendimento</span>
            <a href={ehConversa ? "/agendar/conversa" : pedido.slug ? "/descubra" : `/agendar?servico=${encodeURIComponent(pedido.servicoId)}`}>alterar</a>
          </div>
          <strong>{ehConversa ? pedido.servicoNome : `Plano ${pedido.servicoNome}`}</strong>
          {/* A urgência vai para a equipe; quem está pagando só precisa ver o caso. */}
          {pedido.assuntoTitulo && <p style={{ margin: "4px 0 0", fontSize: 13.5, lineHeight: 1.45 }}>{pedido.assuntoTitulo.split(" — ")[0].replace(/\s*(Sem urgência\.|Urgência:.*)$/, "")}</p>}
          <div className="public-resumo-linha">
            <span>{pedido.modalidade === "sem_agendamento" ? "Sem horário marcado: você envia o caso depois de pagar" : `${labelDia(pedido.dia!)} às ${pedido.hora}`}</span>
          </div>
          <div className="public-resumo-valor" aria-live="polite">
            {coberto ? (
              <>
                <s>{money(pedido.precoCents)}</s>
                <b className="coberto">R$ 0,00</b>
                <em>Coberto pelo seu código</em>
              </>
            ) : (
              <>
                {totalEscolhido < pedido.precoCents && <s>{money(pedido.precoCents)}</s>}
                <b>{money(totalEscolhido)}</b>
                <span>{metodo === "pix" ? "no Pix" : parcelas > 1 ? `em ${parcelas}x de ${money(Math.floor(totalCartao / parcelas))}` : "no cartão, à vista"}</span>
                {totalEscolhido < pedido.precoCents && <em>Você economiza {money(pedido.precoCents - totalEscolhido)}</em>}
              </>
            )}
          </div>
        </div>

        {ehConversa ? (
          <p className="public-ajuda">São 30 minutos por videochamada com o contador e os próximos passos por escrito. <b>O serviço não está incluído:</b> se decidir contratar depois, ele é cobrado à parte.</p>
        ) : (
          <OQueCobre slug={pedido.slug} assuntoId={pedido.assuntoId} recolhido />
        )}

        {etapa === 1 ? (
          <section className="public-bloco">
            <span className="public-eyebrow">Leva menos de um minuto</span>
            <h2>Primeiro, quem é você?</h2>
            <p className="public-ajuda">Usamos o e-mail para criar seu acesso.</p>
            <div className="public-field">
              <label>Nome completo</label>
              <Input value={nome} onChange={(e) => { setNome(e.target.value); salvarRascunho({ nome: e.target.value }); }} placeholder="Ex.: Ana Silva" autoComplete="name" />
            </div>
            <div className="public-field">
              <label>CPF ou CNPJ</label>
              <Input
                value={cpf}
                onChange={(e) => {
                  const v = mascaraDocumento(e.target.value);
                  setCpf(v);
                  salvarRascunho({ cpf: v });
                  void buscarDadosPorCnpj(v);
                }}
                placeholder="000.000.000-00"
                inputMode="numeric"
              />
              {cnpjStatus && <span className="public-busca-status">{cnpjStatus}</span>}
            </div>
            <div className="public-field">
              <label>E-mail</label>
              <Input type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); salvarRascunho({ email: e.target.value }); }} placeholder="voce@email.com" />
              {sugerirEmail(email) && (
                <button type="button" onClick={() => { const certo = sugerirEmail(email)!; setEmail(certo); salvarRascunho({ email: certo }); }} style={{ background: "none", border: 0, padding: "6px 0 0", textAlign: "left", font: "inherit", fontSize: 13, color: "#B4431F", cursor: "pointer" }}>
                  Você quis dizer <b>{sugerirEmail(email)}</b>? Toque para corrigir.
                </button>
              )}
            </div>
            <div className="public-field">
              <label>WhatsApp</label>
              <Input
                value={telefone}
                onChange={(e) => {
                  const v = mascaraTelefone(e.target.value);
                  setTelefone(v);
                  salvarRascunho({ telefone: v });
                }}
                placeholder="(51) 99999-9999"
                inputMode="tel"
                autoComplete="tel"
              />
            </div>
            {alerta && <p className="public-alerta on" role="alert">{alerta}</p>}
            <Button
              className="public-btn-full"
              onClick={() => {
                const problema = problemaIdentidade();
                if (problema) {
                  setAlerta(problema);
                  return;
                }
                setAlerta("");
                setEtapa(2);
              }}
            >
              Continuar
            </Button>
            <p className="public-note">🔒 Conexão segura. Não pedimos senha do banco nem do gov.br nesta etapa.</p>
          </section>
        ) : (
          <>
            <button type="button" className="public-voltar-etapa" onClick={() => setEtapa(1)}>
              ← Voltar aos dados pessoais
            </button>

            <section className="public-bloco" style={{ padding: "14px 18px" }}>
              <div className="public-codigo" style={{ marginBottom: 0 }}>
                {!creditoAberto ? (
                  <button type="button" className="public-link-credito" onClick={() => setCreditoAberto(true)}>
                    Tenho um código de crédito ou desconto
                  </button>
                ) : (
                  <div className="public-field" style={{ marginBottom: 0 }}>
                    <label htmlFor="codigo-desconto">Código de crédito ou desconto</label>
                    <div className="public-pix-copia">
                      <Input id="codigo-desconto" value={creditoCodigo} readOnly={!!creditoAplicado} onChange={(e) => setCreditoCodigo(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === "Enter") void aplicarCredito(); }} placeholder="Ex.: OC-XXXXXXXXXX" style={{ textTransform: "uppercase" }} />
                      {creditoAplicado ? (
                        <Button onClick={() => { setCreditoAplicado(null); setCreditoCodigo(""); setCreditoFeedback(""); sessionStorage.removeItem(CHAVE_CREDITO); }}>Remover</Button>
                      ) : (
                        <Button onClick={aplicarCredito}>Aplicar</Button>
                      )}
                    </div>
                    {creditoFeedback && <span className="public-busca-status">{creditoFeedback}</span>}
                  </div>
                )}
              </div>
            </section>

            {!coberto && (
              <section className="public-bloco">
                <h2>Pagamento</h2>
                <p className="public-ajuda">Escolha como prefere pagar. A confirmação é automática nos dois casos.</p>
                <div className="public-metodo-pagamento">
                  <label className={`public-metodo-opcao ${metodo === "pix" ? "selecionado" : ""}`}>
                    <input type="radio" name="metodo" checked={metodo === "pix"} onChange={() => setMetodo("pix")} />
                    <span>
                      <strong>Pix</strong>
                      <small><b>{money(totalPix)}</b>5% de desconto, à vista</small>
                    </span>
                  </label>
                  <label className={`public-metodo-opcao ${metodo === "cartao" ? "selecionado" : ""}`}>
                    <input type="radio" name="metodo" checked={metodo === "cartao"} onChange={() => setMetodo("cartao")} />
                    <span>
                      <strong>Cartão de crédito</strong>
                      <small><b>{money(totalCartao)}</b>à vista ou em até {MAX_PARCELAS}x sem juros</small>
                    </span>
                  </label>
                </div>

                {metodo === "cartao" && (
                  <div className="public-parcelas" role="group" aria-label="Parcelas no cartão">
                    {opcoesParcelas.map((n) => (
                      <button key={n} type="button" aria-pressed={parcelas === n} className={parcelas === n ? "selecionado" : ""} onClick={() => setParcelas(n)}>
                        <strong>{n === 1 ? "À vista" : `${n}x`}</strong>
                        <small>{money(Math.floor(totalCartao / n))}</small>
                      </button>
                    ))}
                  </div>
                )}

                <div className="public-checkout-confianca">
                  <div>
                    <Building2 size={16} />
                    <span>Quem recebe o pagamento é a <b>HEXX SERVIÇOS DIGITAIS LTDA</b>, empresa responsável pela Olá, Contador.</span>
                  </div>
                  <div>
                    <ShieldCheck size={16} />
                    <span>
                      {metodo === "cartao" && cartaoTransparente
                        ? "Pagamento processado com segurança pela Asaas, com conexão criptografada de ponta a ponta."
                        : "Pagamento processado com segurança pela Asaas — seus dados de cartão não passam pelos nossos servidores."}
                    </span>
                  </div>
                  <div>
                    <Undo2 size={16} />
                    <span>{ehConversa ? "Se a gente não puder atender no horário marcado, você escolhe outro ou recebe o valor de volta." : "Garantia total: se o contador analisar seu caso e não conseguir ajudar, você recebe 100% do valor de volta."}</span>
                  </div>
                </div>

                {metodo === "cartao" && cartaoTransparente && (
                  <div className="public-cartao-form">
                    <div className="public-dupla">
                      <div className="public-field" style={{ flex: 2 }}>
                        <label>CEP do titular</label>
                        <Input value={cep} onChange={(e) => { const v = mascaraCep(e.target.value); setCep(v); salvarRascunho({ cep: v }); void buscarEnderecoPorCep(v); }} placeholder="00000-000" />
                        {cepStatus && <span className="public-busca-status">{cepStatus}</span>}
                      </div>
                      <div className="public-field" style={{ flex: 1 }}>
                        <label>Número</label>
                        <Input value={numero} onChange={(e) => { setNumero(e.target.value); salvarRascunho({ numero: e.target.value }); }} placeholder="123" />
                      </div>
                    </div>
                    <div className="public-field">
                      <label>Número do cartão</label>
                      <Input value={ccNumero} onChange={(e) => setCcNumero(mascaraCartao(e.target.value))} placeholder="0000 0000 0000 0000" inputMode="numeric" autoComplete="cc-number" />
                    </div>
                    <div className="public-field">
                      <label>Nome impresso no cartão</label>
                      <Input value={ccNome} onChange={(e) => setCcNome(e.target.value.toUpperCase())} placeholder="Como está no cartão" autoComplete="cc-name" />
                    </div>
                    <div className="public-dupla">
                      <div className="public-field" style={{ flex: 1 }}>
                        <label>Validade</label>
                        <Input value={ccValidade} onChange={(e) => setCcValidade(mascaraValidade(e.target.value))} placeholder="MM/AA" inputMode="numeric" autoComplete="cc-exp" />
                      </div>
                      <div className="public-field" style={{ flex: 1 }}>
                        <label>CVV</label>
                        <Input value={ccCvv} onChange={(e) => setCcCvv(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="123" inputMode="numeric" autoComplete="cc-csc" />
                      </div>
                    </div>
                  </div>
                )}

              </section>
            )}

            <label className="public-aceite-legal">
              <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
              <span>
                Li e concordo com os <a href="/termos" target="_blank" rel="noopener noreferrer">Termos de Uso</a> e com a{" "}
                <a href="/privacidade" target="_blank" rel="noopener noreferrer">
                  Política de Privacidade
                </a>
                .
              </span>
            </label>

            {alerta && <p className="public-alerta on" role="alert">{alerta}</p>}
            <Button className="public-btn-full" disabled={enviando} onClick={enviar}>
              {enviando
                ? usaCartaoTransparente()
                  ? "Processando pagamento…"
                  : "Enviando…"
                : coberto
                  ? "Confirmar atendimento"
                  : metodo === "pix"
                    ? `Gerar Pix de ${money(totalPix)}`
                    : parcelas > 1
                      ? `Pagar em ${parcelas}x de ${money(Math.floor(totalCartao / parcelas))}`
                      : `Pagar ${money(totalCartao)} no cartão`}
            </Button>
            <DuvidaChamada contexto={`Estava no pagamento: ${pedido.servicoNome}. ${pedido.assuntoTitulo}`} nomeInicial={nome} telefoneInicial={telefone} />
            <p className="public-note">O endereço para a nota fiscal pedimos depois do pagamento.</p>
            <p className="public-note">{pedido.modalidade === "sem_agendamento" ? "O prazo começa a contar quando você envia seu caso e os documentos, depois do pagamento." : "O horário escolhido fica reservado quando o pagamento é confirmado."}</p>
          </>
        )}
      </main>
      </div>
      <SiteFooter enxuto />
    </>
  );
}
