import { redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { MessageCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { HEXX_SITE, linkWhatsApp } from "@/lib/contato";
import { LoginForm } from "./login-form";
import styles from "./login.module.css";

export const metadata = { title: "Entrar", robots: "noindex" };
export const dynamic = "force-dynamic";

const TEXTOS = {
  cliente: { titulo: "Entrar na sua área", sub: "Acompanhe o seu pedido, converse com a equipe e envie documentos." },
  contador: { titulo: "Painel do escritório", sub: "Entre com a conta cadastrada pelo escritório." },
} as const;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ recovery?: string; role?: string; erro?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  // Com erro=acesso a conta está logada mas não tem área nenhuma: redirecionar
  // de novo para /painel criaria um vaivém sem fim.
  if (supabase && params.recovery !== "1" && params.erro !== "acesso") {
    const { data } = await supabase.auth.getClaims();
    if (data?.claims?.sub) redirect("/painel");
  }

  const papel = params.role === "contador" ? "contador" : "cliente";
  const textos = TEXTOS[papel];

  return (
    <div className={styles.shell}>
      <header className={styles.topo}>
        <div className={styles.topoLinha}>
          <Link className={styles.marca} href="/" aria-label="Olá, Contador: página inicial">
            <Image src="/logo-light.svg" alt="" width={30} height={31} priority />
            <span>
              Olá<i>,</i> Contador<i>.</i>
            </span>
          </Link>
          <Link className={styles.voltar} href="/">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
            <span>Início</span>
          </Link>
        </div>
        <div className={styles.titulo}>
          <span className={styles.selo}>{papel === "contador" ? "Acesso da equipe" : "Sem senha: o código chega no seu e-mail"}</span>
          <h1>{textos.titulo}</h1>
          <p>{textos.sub}</p>
        </div>
      </header>

      <div className={styles.cartao}>
        <div className={styles.cartaoCorpo}>
          <LoginForm papel={papel} />
        </div>

        {papel === "cliente" && (
          <div className={styles.ajuda}>
            <a className={styles.whats} href={linkWhatsApp("Olá! Sou cliente da Olá, Contador e não estou conseguindo entrar na minha área.")} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={18} aria-hidden="true" />
              <span>Não consegue entrar? Fale no WhatsApp</span>
            </a>
          </div>
        )}

        <p className={styles.foot}>
          {papel === "cliente" ? (
            <>
              Ainda não é cliente? <Link href="/precos">Ver serviços e preços</Link>
              <br />
              É da equipe? <Link href="/login?role=contador">Entrar no painel</Link>
            </>
          ) : (
            <>
              É cliente? <Link href="/login">Entrar na sua área</Link>
            </>
          )}
          <br />
          Um serviço da <a href={HEXX_SITE} target="_blank" rel="noopener noreferrer">Hexx Contabilidade Digital</a>
        </p>
      </div>
    </div>
  );
}
