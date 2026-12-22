import { Suspense } from "react";
import Link from "next/link";
import { AbrirChat } from "@/components/chat-site";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { VIDEO_ABERTA } from "@/lib/conversa";
import { TopoEscuro, visual as v } from "../../blocos";
import f from "../../funil.module.css";
import { AgendarClient } from "../agendar-client";

export const metadata = { title: "Videochamada com o contador", robots: "noindex" };

export default function MarcarConversaPage() {
  if (!VIDEO_ABERTA) {
    return (
      <>
        <SiteHeader />
        <div className={`${v.pagina} ${f.pagina}`}>
          <TopoEscuro
            selo="Videochamada com o contador"
            titulo={<>Serviço em <em>manutenção</em></>}
            sub="A agenda de videochamadas volta em breve."
          />
          <main className="public-shell">
            <section className="public-bloco">
              <h2>Enquanto isso, fale com a equipe</h2>
              <p className="public-ajuda">O atendimento por chat é grátis: a Clara responde na hora e a equipe, em até 24 horas.</p>
              <AbrirChat className={v.heroBotao}>Falar com a equipe</AbrirChat>
              <p className="public-ajuda" style={{ textAlign: "center", margin: "16px 0 0" }}><Link href="/#resolver">Ver serviços e preços</Link></p>
            </section>
          </main>
        </div>
        <SiteFooter />
      </>
    );
  }
  return (
    <Suspense fallback={null}>
      <AgendarClient conversa />
    </Suspense>
  );
}
