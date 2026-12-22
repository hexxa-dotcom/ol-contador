import { OQueCobre } from "@/components/o-que-cobre";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { 
  getAllServicos, 
  getServicoBySlug, 
  getRelatedServicos 
} from "@/lib/servicos";
import { SiteHeader, SiteFooter } from "@/components/site-shell";
import { LeadForm } from "@/components/lead-form";
import { ShieldCheck, Clock, FileCheck2, ChevronRight, FileText, RefreshCcw, CalendarCheck, User, Store, Building2, Check } from "lucide-react";
import { FaqAccordion } from "../../faq-accordion";
import { AvisoPerdaoMei } from "@/components/aviso-perdao-mei";
import { TopoEscuro, ClaraBloco, visual as v } from "../../blocos";
import s from "./servico.module.css";
import { descricaoBusca } from "@/lib/seo";

interface Props {
  params: Promise<{ slug: string }>;
}

// Renova uma vez por dia: o aviso do perdão do MEI muda com a data.
export const revalidate = 86400;

export async function generateStaticParams() {
  const servicos = getAllServicos();
  return servicos.map((s) => ({
    slug: s.slug,
  }));
}

// Nome curto do serviço e o preço: é o que cabe na linha azul do Google.
function tituloBusca(nome: string, sobMedida: boolean, precoCents: number): string {
  const completo = sobMedida ? `${nome}: contador online` : `${nome}: contador por R$ ${Math.round(precoCents / 100)}`;
  return completo.length <= 49 ? completo : nome;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const servico = getServicoBySlug(slug);

  if (!servico) {
    return {
      title: "Serviço não encontrado",
    };
  }

  const url = `https://www.olacontador.com.br/servicos/${servico.slug}`;

  return {
    title: tituloBusca(servico.nomeBusca ?? servico.shortTitle, servico.categorySlug === "pequenas-empresas", servico.priceCents),
    description: descricaoBusca(servico.description),
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: `${servico.title} — Olá, Contador`,
      description: servico.excerpt,
      url,
      siteName: "Olá, Contador",
      locale: "pt_BR",
      type: "website",
    },
    keywords: servico.tags,
  };
}

export default async function ServicoDetailPage({ params }: Props) {
  const { slug } = await params;
  const servico = getServicoBySlug(slug);

  if (!servico) {
    notFound();
  }

  const related = getRelatedServicos(servico.slug, 3);
  const pageUrl = `https://www.olacontador.com.br/servicos/${servico.slug}`;

  // Triple Schema.org Graph
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        "@id": `${pageUrl}#service`,
        name: servico.title,
        description: servico.description,
        serviceType: servico.shortTitle,
        category: servico.category,
        url: pageUrl,
        provider: {
          "@type": "Organization",
          name: "Olá, Contador",
          url: "https://www.olacontador.com.br",
          logo: {
            "@type": "ImageObject",
            url: "https://www.olacontador.com.br/logo.svg",
          },
        },
        areaServed: {
          "@type": "Country",
          name: "BR",
        },
        offers: {
          "@type": "Offer",
          price: (servico.priceCents / 100).toFixed(2),
          priceCurrency: "BRL",
          availability: "https://schema.org/InStock",
          url: pageUrl,
        },
      },
      {
        "@type": "FAQPage",
        "@id": `${pageUrl}#faq`,
        mainEntity: servico.faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${pageUrl}#breadcrumbs`,
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Início",
            item: "https://www.olacontador.com.br",
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Serviços",
            item: "https://www.olacontador.com.br/servicos",
          },
          {
            "@type": "ListItem",
            position: 3,
            name: servico.shortTitle,
            item: pageUrl,
          },
        ],
      },
    ],
  };

  const perfil = servico.categorySlug === "pessoa-fisica" ? s.pf : servico.categorySlug === "mei" ? s.mei : s.emp;
  const IconePerfil = servico.categorySlug === "pessoa-fisica" ? User : servico.categorySlug === "mei" ? Store : Building2;
  const nomePerfil = servico.categorySlug === "pessoa-fisica" ? "Pessoa física" : servico.categorySlug === "mei" ? "MEI" : "Empresa";
  const isSobDemanda = servico.categorySlug === "pequenas-empresas";
  const targetPlano = servico.serviceParam || (isSobDemanda ? "sob-demanda" : servico.categorySlug === "mei" ? "pj" : "pf");
  const reais = (c: number) => (c / 100).toLocaleString("pt-BR", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
  const hrefContratar = `/agendar?plano=${targetPlano}&caso=${servico.slug}`;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SiteHeader active="servicos" />

      <main className={`${v.pagina} ${perfil}`}>
        <TopoEscuro
          selo={nomePerfil}
          titulo={servico.title}
          sub={servico.subtitle}
        >
          <nav className={s.migalhas} aria-label="Navegação">
            <Link href="/">Início</Link> <ChevronRight size={12} /> <Link href="/servicos">Serviços</Link> <ChevronRight size={12} /> <span>{servico.shortTitle}</span>
          </nav>
        </TopoEscuro>

        <div className={v.conteudo}>
          {servico.categorySlug === "mei" && <AvisoPerdaoMei />}
          <div className={s.layout}>
            <aside className={s.lateral}>
              <div className={s.compra}>
                <div className={s.faixa}>
                  <span className={s.bola}><IconePerfil size={20} /></span>
                  <div><small>{nomePerfil}</small><strong>{servico.shortTitle}</strong></div>
                </div>
                <div className={s.compraCorpo}>
                  <div className={s.preco}>
                    <div>
                      <div className={s.apartir}>{isSobDemanda ? "a partir de" : "valor fechado"}</div>
                      <div className={s.valor}><small>R$</small>{reais(servico.priceCents)}</div>
                      <div className={s.unico}>pagamento único</div>
                    </div>
                    <div className={s.formas}>
                      <b>3x de R$ {reais(Math.round(servico.priceCents / 3))}</b><br />
                      ou <b>R$ {reais(Math.round(servico.priceCents * 0.95))}</b> no Pix
                    </div>
                  </div>
                  <Link href={hrefContratar} className={s.botao}>Contratar agora</Link>
                  <p className={s.gratis}>Antes de pagar, <b>a análise é grátis</b></p>
                  <ul className={s.beneficios}>
                    <li><Clock size={16} /> Prazo: {servico.prazo}</li>
                    <li><FileCheck2 size={16} /> Relatório assinado pelo contador, com CRC</li>
                    <li><RefreshCcw size={16} /> Retorno grátis em até 7 dias</li>
                    <li><ShieldCheck size={16} /> <span>Não resolveu, devolvemos o valor. <Link href="/termos#garantia">Ver a garantia</Link></span></li>
                  </ul>
                  <OQueCobre slug={servico.slug} />
                  {isSobDemanda ? (
                    <LeadForm servicoSlug={servico.slug} ctaLabel="Não sei se é esse o meu serviço — falar com a gente" />
                  ) : null}
                </div>
              </div>
            </aside>

            <div className={s.principal}>
              <section className={v.bloco}>
                <h2 className={s.titulo}>Sobre este atendimento</h2>
                <p className={s.texto}>{servico.description}</p>
                {servico.guia && (
                  <p className={s.texto}><Link href={servico.guia.href} className={s.link}>{servico.guia.label} →</Link></p>
                )}
                <p className={s.indicado}><b>Indicado para:</b> {servico.publicoAlvo}</p>
              </section>

              <section className={v.bloco}>
                <h2 className={s.titulo}>O que está incluso</h2>
                <ul className={s.checks}>
                  {servico.oQueEstaIncluso.map((item, i) => (
                    <li key={i}><i><Check size={12} strokeWidth={3.5} /></i><span>{item}</span></li>
                  ))}
                </ul>
              </section>

              <section className={v.bloco}>
                <h2 className={s.titulo}>Documentos necessários</h2>
                <ul className={s.docs}>
                  {servico.documentosNecessarios.map((doc, i) => (
                    <li key={i}><FileText size={18} /><span>{doc}</span></li>
                  ))}
                </ul>
              </section>

              <section className={v.bloco}>
                <h2 className={s.titulo}>Como funciona</h2>
                <ol className={s.etapas}>
                  {servico.passoAPasso.map((p, i) => (
                    <li key={i}><i>{i + 1}</i><div><b>{p.titulo}</b><span>{p.descricao}</span></div></li>
                  ))}
                </ol>
              </section>

              <section>
                <h2 className={s.tituloFora}>Perguntas sobre este serviço</h2>
                <FaqAccordion faqList={servico.faqs.map((f) => ({ p: f.question, r: f.answer }))} />
              </section>

              <ClaraBloco contexto={`Está na página do serviço ${servico.shortTitle} e quer a análise grátis.`} />

              {related.length > 0 && (
                <section className={v.bloco}>
                  <h2 className={s.titulo}>Serviços parecidos</h2>
                  <div className={s.relacionados}>
                    {related.map((rel) => (
                      <Link key={rel.slug} href={`/servicos/${rel.slug}`}>
                        <span>{rel.shortTitle}</span>
                        <span>R$ {reais(rel.priceCents)} <ChevronRight size={15} /></span>
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
