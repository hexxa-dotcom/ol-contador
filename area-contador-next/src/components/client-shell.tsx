"use client";

import { useEffect, useRef, useState, type ElementType } from "react";
import Image from "next/image";
import { ErroDeTela } from "@/components/erro-tela";
import Link from "next/link";
import {
  Bell, CalendarDays, CheckCircle2, ChevronDown, ClipboardList, FolderOpen,
  HelpCircle, History, House, Inbox, Landmark, Lock, LogOut, MessageCircle,
  PanelLeftClose, PanelLeftOpen, UserRound, X,
} from "lucide-react";
import { Badge, Button } from "@/components/ui/primitives";
import { AnimatePresence, motion } from "framer-motion";
import dynamic from "next/dynamic";

const LoadingFallback = () => (
  <div className="flex flex-1 items-center justify-center min-h-[50vh]">
    <div className="w-8 h-8 rounded-full border-4 border-coral-accent border-t-transparent animate-spin" />
  </div>
);

const PortalAgendaView = dynamic(() => import("@/components/client-views").then(mod => mod.PortalAgendaView), { loading: LoadingFallback });
const PortalAtendimentoView = dynamic(() => import("@/components/client-views").then(mod => mod.PortalAtendimentoView), { loading: LoadingFallback });
const PortalCaixaPostalView = dynamic(() => import("@/components/client-views").then(mod => mod.PortalCaixaPostalView), { loading: LoadingFallback });
const PortalDashboardView = dynamic(() => import("@/components/client-views").then(mod => mod.PortalDashboardView), { loading: LoadingFallback });
const PortalDocumentosView = dynamic(() => import("@/components/client-views").then(mod => mod.PortalDocumentosView), { loading: LoadingFallback });
const PortalFaqView = dynamic(() => import("@/components/client-views").then(mod => mod.PortalFaqView), { loading: LoadingFallback });
const PortalHistoricoView = dynamic(() => import("@/components/client-views").then(mod => mod.PortalHistoricoView), { loading: LoadingFallback });
const PortalPerfilView = dynamic(() => import("@/components/client-views").then(mod => mod.PortalPerfilView), { loading: LoadingFallback });
const PortalRadarView = dynamic(() => import("@/components/client-views").then(mod => mod.PortalRadarView), { loading: LoadingFallback });
const PortalTriagemView = dynamic(() => import("@/components/client-views").then(mod => mod.PortalTriagemView), { loading: LoadingFallback });
import type { PortalData } from "@/lib/portal";
import { signOut } from "@/app/auth/actions";
import { InstalarApp } from "@/components/instalar-app";

type NavItem = { id: string; label: string; shortLabel?: string; icon: ElementType; badge?: number };

export function ClientShell({ data }: { data: PortalData }) {
  const navItems: NavItem[] = [
    { id: "dashboard", label: "Início", icon: House },
    // Sem reunião contratada, o chat fica trancado: o item mostra um cadeado
    // e a tela explica que a conversa é por Mensagens.
    { id: "atendimento", label: "Falar com Contador", shortLabel: "Contador", icon: data.client.atendimentoModalidade === "sem_agendamento" ? Lock : MessageCircle, badge: data.unreadMessages },
    { id: "triagem", label: "Meu Atendimento", shortLabel: "Atendimento", icon: ClipboardList, badge: !data.triagem || data.triagem.status !== "enviada" ? 1 : undefined },
    { id: "caixa-postal", label: "Mensagens", icon: Inbox, badge: data.unreadMail },
    { id: "documentos", label: "Meus Documentos", shortLabel: "Documentos", icon: FolderOpen },
    { id: "agendamento", label: "Agendar Horário", shortLabel: "Agenda", icon: CalendarDays },
    { id: "radar", label: "Consultar CPF/CNPJ", shortLabel: "CPF/CNPJ", icon: Landmark },
    { id: "historico", label: "Histórico de Atendimentos", shortLabel: "Histórico", icon: History },
  ];
  const allowedSections = new Set([...navItems.map((item) => item.id), "perfil", "faq"]);
  // Atalhos fixos da barra de baixo. Quem contratou sem horário marcado
  // acompanha o caso por "Atendimento" e fala por "Mensagens" (o chat dele só
  // redireciona pra lá); quem agenda continua com "Contador" e "Agenda".
  const semAgendamento = data.client.atendimentoModalidade === "sem_agendamento";
  const idsNaBarraFixa = semAgendamento
    ? ["dashboard", "triagem", "documentos", "caixa-postal"]
    : ["dashboard", "documentos", "atendimento", "agendamento"];
  const atalhosBarra = idsNaBarraFixa.flatMap((id) => navItems.filter((item) => item.id === id));
  // No menuzinho "Mais" (mobile), só entra quem NÃO tem atalho fixo na barra
  // debaixo — evita repetir botões e dá o dobro de espaço pros cards.
  const navItemsMenuMais = navItems.filter((item) => !idsNaBarraFixa.includes(item.id));
  // Aviso no "Mais": não perder mensagem nova de uma tela que está lá dentro.
  const avisosNoMais = navItemsMenuMais.reduce((total, item) => total + (item.id !== "triagem" ? item.badge ?? 0 : 0), 0);
  // Onboarding obrigatório: cliente que acabou de pagar pela primeira vez
  // fica preso na triagem até enviá-la — mesmo comportamento do cliente.js
  // legado (entrarNaTriagemObrigatoria). Só "Sair com segurança" continua
  // liberado, como válvula de escape.
  const onboardingPendente = data.client.onboardingPendente;
  // Primeira entrada guiada: enquanto o cliente não terminou de enviar as
  // informações do caso, ele abre direto no passo a passo do envio. Depois de
  // enviado, a área abre no Início, que vira a tela de acompanhamento.
  const temAtendimentoAberto =
    data.atendimentosExpress.some((item) => item.status !== "concluido" && item.status !== "cancelado") ||
    data.appointments.some((item) => item.status !== "done" && item.status !== "cancelled");
  const envioPendente = temAtendimentoAberto && data.triagem?.status !== "enviada" && !data.reports.length;
  const telaInicial = onboardingPendente || envioPendente ? "triagem" : "dashboard";

  const [active, setActive] = useState(telaInicial);
  const [collapsed, setCollapsed] = useState(true);
  const [mobile, setMobile] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [feedback, setFeedback] = useState("");
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);
  // Acessibilidade: tamanho de texto ajustável pelo cliente, persistido no
  // navegador. `zoom` (não `font-size`) porque escala o portal inteiro —
  // botões, ícones, espaçamento — não só o texto, que é o que de fato ajuda
  // quem tem baixa visão ou pouca familiaridade com telas pequenas.
  const [fontScale, setFontScale] = useState(1);
  useEffect(() => {
    const saved = Number(window.localStorage.getItem("oc-portal-zoom"));
    if (saved && [0.9, 1, 1.15, 1.3].includes(saved)) setFontScale(saved);
  }, []);
  function ajustarFontScale(value: number) {
    setFontScale(value);
    window.localStorage.setItem("oc-portal-zoom", String(value));
  }

  useEffect(() => {
    // Sincroniza a seção ativa com a hash da URL — carga inicial e sempre
    // que o usuário aperta "voltar"/"avançar" (nativo do celular incluso).
    // Sem o listener de popstate, navigate() empilhava a hash certinho, mas
    // nada reagia ao voltar: ficava preso na última seção até o histórico
    // esgotar e sair do app de vez, direto pro site público.
    function syncFromHash() {
      if (onboardingPendente) return;
      const section = window.location.hash.replace("#", "");
      setMobile(false); // o "voltar" do celular também fecha o menu "Mais"
      setActive(allowedSections.has(section) ? section : telaInicial);
    }
    syncFromHash();
    window.addEventListener("popstate", syncFromHash);
    return () => window.removeEventListener("popstate", syncFromHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!accountMenuOpen && !notificationOpen && !mobile) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (accountMenuOpen && !accountMenuRef.current?.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (notificationOpen && !notificationRef.current?.contains(event.target as Node)) {
        setNotificationOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAccountMenuOpen(false);
        setNotificationOpen(false);
        setMobile(false);
      }
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [accountMenuOpen, notificationOpen, mobile]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const showFeedback = (event: Event) => {
      const message = (event as CustomEvent<string>).detail;
      setFeedback(message);
      clearTimeout(timer);
      timer = setTimeout(() => setFeedback(""), 3600);
    };
    window.addEventListener("app-feedback", showFeedback);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("app-feedback", showFeedback);
    };
  }, []);

  function navigate(id: string) {
    if (onboardingPendente && id !== "triagem") return;
    setActive(id);
    setMobile(false);
    setAccountMenuOpen(false);
    setNotificationOpen(false);
    // pushState (não replaceState) empilha uma entrada de histórico por
    // navegação — é o que faz o botão "voltar" do celular voltar pra seção
    // anterior do app em vez de sair direto pro site público.
    if (window.location.hash !== `#${id}`) window.history.pushState(null, "", `#${id}`);
  }

  const initials = data.client.name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "OC";
  const notificationCount = data.unreadMessages + data.unreadMail;

  const clientNotifications: { id: string; text: string; time?: string; unread: boolean; target: string }[] = [];

  if (data.unreadMessages > 0) {
    clientNotifications.push({
      id: "unread-chat",
      text: `Você tem ${data.unreadMessages} nova${data.unreadMessages > 1 ? "s" : ""} mensagem${data.unreadMessages > 1 ? "s" : ""} no chat com o contador`,
      unread: true,
      target: "atendimento",
    });
  }

  data.mailbox.forEach((mail) => {
    if (!mail.lida) {
      clientNotifications.push({
        id: `mail-${mail.id}`,
        text: mail.assunto || "Nova mensagem do escritório",
        time: mail.createdAt ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(mail.createdAt)) : undefined,
        unread: true,
        target: "caixa-postal",
      });
    }
  });

  data.reports.forEach((rep) => {
    clientNotifications.push({
      id: `report-${rep.id}`,
      text: `Relatório disponível: ${rep.titulo || "Parecer Técnico Contábil"}`,
      time: rep.createdAt ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(rep.createdAt)) : undefined,
      unread: false,
      target: "historico",
    });
  });

  const proximoAgendamento = data.appointments.find((a) => a.status !== "done" && a.status !== "cancelled");
  if (proximoAgendamento && proximoAgendamento.date) {
    clientNotifications.push({
      id: `apt-${proximoAgendamento.id}`,
      text: `Atendimento agendado para ${proximoAgendamento.date} às ${proximoAgendamento.time || "horário marcado"}`,
      unread: false,
      target: "agendamento",
    });
  }

  return (
    <div
      className={`app-shell portal-shell view-${active} ${active === "atendimento" ? "hide-mobile-topbar" : "show-mobile-topbar"} ${active === "atendimento" ? "chat-view-active" : ""}`}
      style={{ zoom: fontScale }}
    >
      {mobile && <button className="mobile-overlay" aria-label="Fechar menu" onClick={() => setMobile(false)} />}
      <aside className={`sidebar ${collapsed ? "collapsed" : ""} ${mobile ? "mobile-open" : ""}`}>
        {mobile && <div className="sidebar-sheet-handle" aria-hidden="true" />}
        <div className="sidebar-header">
          <button
            type="button"
            className="sidebar-toggle-btn"
            aria-label={collapsed ? "Expandir menu lateral" : "Recolher menu lateral"}
            title={collapsed && !mobile ? "Expandir menu" : undefined}
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
            {(!collapsed || mobile) && <span>Recolher</span>}
          </button>
          {mobile && (
            <div className="sidebar-mobile-title-wrap">
              <span className="sidebar-mobile-avatar" aria-hidden="true">{initials}</span>
              <span className="sidebar-mobile-title">{data.client.name.split(/\s+/)[0] || "Menu"}</span>
            </div>
          )}
          {mobile && (
            <Button aria-label="Fechar menu" className="icon ghost mobile-close" onClick={() => setMobile(false)}>
              <X size={18} />
            </Button>
          )}
        </div>
        {mobile ? (
          <nav className="sidebar-mobile-grid">
            {navItemsMenuMais.map(({ id, label, shortLabel, icon: Icon, badge }) => {
              const bloqueado = onboardingPendente && id !== "triagem";
              return (
                <button
                  className={active === id ? "active" : ""}
                  key={id}
                  onClick={() => navigate(id)}
                  disabled={bloqueado}
                  aria-label={label}
                  aria-current={active === id ? "page" : undefined}
                  aria-disabled={bloqueado}
                >
                  <span className="sidebar-mobile-grid-icon">
                    {bloqueado ? <Lock size={19} strokeWidth={1.9} /> : <Icon size={19} strokeWidth={1.9} />}
                    {!bloqueado && typeof badge === "number" && badge > 0 && <Badge className="nav-count">{badge > 99 ? "99+" : badge}</Badge>}
                  </span>
                  <span>{shortLabel || label}</span>
                </button>
              );
            })}
          </nav>
        ) : (
          <nav>
            {navItems.map(({ id, label, icon: Icon, badge }) => {
              const bloqueado = onboardingPendente && id !== "triagem";
              return (
                <button
                  className={active === id ? "active" : ""}
                  key={id}
                  onClick={() => navigate(id)}
                  disabled={bloqueado}
                  title={bloqueado ? `${label} — disponível após enviar o pré-atendimento` : (collapsed ? label : undefined)}
                  data-tooltip={collapsed ? label : undefined}
                  aria-label={collapsed ? label : undefined}
                  aria-current={active === id ? "page" : undefined}
                  aria-disabled={bloqueado}
                >
                  {bloqueado ? <Lock size={18} strokeWidth={1.9} /> : <Icon size={21} strokeWidth={1.9} />}
                  {!collapsed && <span>{label}</span>}
                  {!bloqueado && typeof badge === "number" && badge > 0 && <Badge className="nav-count">{badge > 99 ? "99+" : badge}</Badge>}
                </button>
              );
            })}
          </nav>
        )}
        {/* No celular a topbar (com o menu da conta) some fora do Início —
            então esse menuzinho de baixo é o único lugar pra Perfil, Ajuda e
            Sair em qualquer outra tela. Ficam discretos, fora do grid de
            cards, porque são ações secundárias (conta), não navegação. */}
        {mobile && (
          <div className="sidebar-mobile-extra">
            <div className="sidebar-mobile-extra-row">
              <button onClick={() => navigate("perfil")} disabled={onboardingPendente}>
                <UserRound size={16} strokeWidth={1.9} />
                <span>Meu perfil</span>
              </button>
              <button onClick={() => navigate("faq")} disabled={onboardingPendente}>
                <HelpCircle size={16} strokeWidth={1.9} />
                <span>Ajuda</span>
              </button>
            </div>
            <div className="sidebar-mobile-fonte" role="group" aria-label="Tamanho do texto">
              <span>Tamanho do texto</span>
              <div>
                <button type="button" aria-label="Texto normal" aria-pressed={fontScale === 1} onClick={() => ajustarFontScale(1)}>A</button>
                <button type="button" aria-label="Texto grande" aria-pressed={fontScale === 1.15} onClick={() => ajustarFontScale(1.15)}>A+</button>
                <button type="button" aria-label="Texto extra grande" aria-pressed={fontScale === 1.3} onClick={() => ajustarFontScale(1.3)}>A++</button>
              </div>
            </div>
            <InstalarApp className="sidebar-mobile-instalar" rotulo="Instalar o app no celular" />
            <form action={signOut}>
              <button className="danger" type="submit">
                <LogOut size={16} strokeWidth={1.9} />
                <span>Sair com segurança</span>
              </button>
            </form>
          </div>
        )}
      </aside>
      <main className="workspace">
        <header className="topbar">
          <div className="topbar-left">
            <div className="topbar-brand-wrap">
              <Link href="/portal" className="topbar-brand-link" onClick={() => navigate("dashboard")}>
                {/* No celular o topo é verde como no site: lá entra a versão clara do mesmo logo. */}
                <Image src="/logo.svg" alt="Olá, Contador" width={44} height={45} priority className="topbar-brand-img topbar-logo-escuro" />
                <Image src="/logo-light.svg" alt="" aria-hidden="true" width={44} height={45} priority className="topbar-brand-img topbar-logo-claro" />
                <span className="topbar-brand-text">
                  Olá<i>,</i> Contador<i>.</i>
                </span>
              </Link>
            </div>
          </div>
          <div className="topbar-actions">
            <div className="notification-wrap" ref={notificationRef}>
              <Button
                aria-label="Notificações"
                aria-expanded={notificationOpen}
                className={`icon floating-notification notification-button ${notificationOpen ? "is-open" : ""}`}
                onClick={() => {
                  if (onboardingPendente) return;
                  setNotificationOpen((value) => !value);
                  setAccountMenuOpen(false);
                }}
                disabled={onboardingPendente}
                title={onboardingPendente ? "Disponível após enviar o pré-atendimento" : "Notificações"}
              >
                <Bell size={18} />
                {!onboardingPendente && notificationCount > 0 && <span className="top-notification-count">{notificationCount > 99 ? "99+" : notificationCount}</span>}
              </Button>
              <AnimatePresence>
                {notificationOpen && (
                  <motion.div
                    key="notification-popover"
                    className="notification-popover"
                    role="dialog"
                    aria-label="Notificações recentes"
                    initial={{ opacity: 0, y: -4, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
                  >
                    <div className="popover-title">
                      <div>
                        <strong>Notificações</strong>
                        <small>{notificationCount ? `${notificationCount} não lida${notificationCount === 1 ? "" : "s"}` : "Tudo em dia"}</small>
                      </div>
                      <Badge>{clientNotifications.length}</Badge>
                    </div>
                    <div className="notification-list">
                      {clientNotifications.length > 0 ? (
                        clientNotifications.slice(0, 5).map((item) => (
                          <button
                            key={item.id}
                            onClick={() => {
                              navigate(item.target);
                              setNotificationOpen(false);
                            }}
                            className={item.unread ? "unread" : ""}
                          >
                            <span className="notification-dot" />
                            <span>
                              <strong>{item.text}</strong>
                              {item.time && <small>{item.time}</small>}
                            </span>
                          </button>
                        ))
                      ) : (
                        <div className="notification-empty">Nenhuma notificação recente.</div>
                      )}
                    </div>
                    <button className="popover-footer" onClick={() => { navigate("caixa-postal"); setNotificationOpen(false); }}>
                      Ver todas as mensagens <ChevronDown size={15} style={{ transform: "rotate(-90deg)" }} />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div className="account-menu-wrap" ref={accountMenuRef}>
              <button className="account-glass" onClick={() => setAccountMenuOpen((value) => !value)} aria-label={`Abrir menu de ${data.client.name}`} aria-expanded={accountMenuOpen} aria-controls="account-popover">
                <div className="avatar">{initials}</div>
                <div className="account-copy">
                  <strong>{data.client.name}</strong>
                  <small>Cliente</small>
                </div>
                <ChevronDown className={accountMenuOpen ? "rotated" : ""} size={15} />
              </button>
              <AnimatePresence>
                {accountMenuOpen && (
                  <motion.div
                    key="account-popover"
                    className="account-popover"
                    id="account-popover"
                    role="menu"
                    initial={{ opacity: 0, y: -4, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={{ duration: 0.14, ease: [0, 0, 0.58, 1] }}
                  >
                    <div className="account-popover-head">
                      <strong>{data.client.name}</strong>
                      <small>{data.client.email}</small>
                    </div>
                    <button role="menuitem" onClick={() => navigate("perfil")} disabled={onboardingPendente}>
                      <UserRound size={16} />
                      <span>Meu perfil</span>
                    </button>
                    <button role="menuitem" onClick={() => navigate("faq")} disabled={onboardingPendente}>
                      <HelpCircle size={16} />
                      <span>Ajuda</span>
                    </button>
                    <div className="account-menu-separator" />
                    <div className="account-menu-font-size" role="group" aria-label="Tamanho do texto">
                      <span>Tamanho do texto</span>
                      <div className="account-menu-font-buttons">
                        <button type="button" aria-label="Texto normal" aria-pressed={fontScale === 1} onClick={() => ajustarFontScale(1)}>A</button>
                        <button type="button" aria-label="Texto grande" aria-pressed={fontScale === 1.15} onClick={() => ajustarFontScale(1.15)}>A+</button>
                        <button type="button" aria-label="Texto extra grande" aria-pressed={fontScale === 1.3} onClick={() => ajustarFontScale(1.3)}>A++</button>
                      </div>
                    </div>
                    <div className="account-menu-separator" />
                    <form action={signOut}>
                      <button className="danger" role="menuitem" type="submit">
                        <LogOut size={16} />
                        <span>Sair com segurança</span>
                      </button>
                    </form>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>
        {onboardingPendente && (
          <div className="onboarding-banner">
            <Lock size={15} />
            <span>Conte o que aconteceu para liberar o resto da sua área — é rápido, e o rascunho fica salvo sozinho.</span>
          </div>
        )}
        <div className="workspace-scroll">
          <div className="view-transition" key={active}>
            <ErroDeTela resetKey={active}>
            {active === "dashboard" ? (
              <PortalDashboardView data={data} onNavigate={navigate} />
            ) : active === "atendimento" ? (
              <PortalAtendimentoView messages={data.messages} contador={data.contador} clientId={data.client.id} clientStatus={data.client.status} appointments={data.appointments} atendimentosExpress={data.atendimentosExpress} triagem={data.triagem} reports={data.reports} catalogo={data.triagemCatalogo} documents={data.documents} onNavigate={navigate} semChat={semAgendamento} />
            ) : active === "agendamento" ? (
              <PortalAgendaView
                clientId={data.client.id}
                appointments={data.appointments}
                servicos={data.servicos}
                agendaHorarios={data.agendaHorarios}
                agendaDiasBloqueados={data.agendaDiasBloqueados}
                agendaOcupados={data.agendaOcupados}
              />
            ) : active === "triagem" ? (
              <PortalTriagemView
                triagem={data.triagem}
                catalogo={data.triagemCatalogo}
                regras={data.triagemRegras}
                clientId={data.client.id}
                senhaDefinida={data.client.senhaDefinida}
                cadastro={data.client}
                documents={data.documents}
                appointments={data.appointments}
                atendimentosExpress={data.atendimentosExpress}
                onNavigate={navigate}
              />
            ) : active === "documentos" ? (
              <PortalDocumentosView clientId={data.client.id} documents={data.documents} reports={data.reports} />
            ) : active === "caixa-postal" ? (
              <PortalCaixaPostalView clientId={data.client.id} mailbox={data.mailbox} />
            ) : active === "radar" ? (
              <PortalRadarView clientId={data.client.id} caixaPostalNovas={data.client.caixaPostalNovas} />
            ) : active === "historico" ? (
              <PortalHistoricoView appointments={data.appointments} reports={data.reports} atendimentosExpress={data.atendimentosExpress} onNavigate={navigate} />
            ) : active === "perfil" ? (
              <PortalPerfilView client={data.client} />
            ) : active === "faq" ? (
              <PortalFaqView onNavigate={navigate} />
            ) : (
              <PortalDashboardView data={data} onNavigate={navigate} />
            )}
            </ErroDeTela>
          </div>
        </div>
      </main>

      {/* BOTTOM NAVIGATION BAR MOBILE CLIENTE */}
      <nav className="bottom-nav" aria-label="Navegação rápida do cliente">
        {atalhosBarra.map(({ id, label, shortLabel, icon: Icon, badge }) => {
          const bloqueado = onboardingPendente && id !== "triagem";
          return (
            <button
              key={id}
              type="button"
              className={`bottom-nav-item ${active === id ? "active" : ""}`}
              onClick={() => navigate(id)}
              disabled={bloqueado}
              aria-current={active === id ? "page" : undefined}
            >
              <Icon size={20} />
              <span>{shortLabel || label}</span>
              {!bloqueado && typeof badge === "number" && badge > 0 && (
                <span className="bottom-nav-badge">{badge > 9 ? "9+" : badge}</span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          className={`bottom-nav-item ${!idsNaBarraFixa.includes(active) ? "active" : ""}`}
          onClick={() => setMobile(true)}
          aria-label={`Abrir menu de ${data.client.name}`}
        >
          <span className="bottom-nav-avatar" aria-hidden="true">{initials}</span>
          <span>Menu</span>
          {!onboardingPendente && avisosNoMais > 0 && (
            <span className="bottom-nav-badge">{avisosNoMais > 9 ? "9+" : avisosNoMais}</span>
          )}
        </button>
      </nav>

      <AnimatePresence>
        {feedback && (
          <motion.div
            key="action-toast"
            className="action-toast"
            role="status"
            initial={{ opacity: 0, x: "-50%", y: -12, scale: 0.97 }}
            animate={{ opacity: 1, x: "-50%", y: 0, scale: 1 }}
            exit={{ opacity: 0, x: "-50%", y: -12, scale: 0.97 }}
            transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <CheckCircle2 size={17} />
            <span>{feedback}</span>
            <button aria-label="Fechar aviso" onClick={() => setFeedback("")}>
              <X size={15} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
