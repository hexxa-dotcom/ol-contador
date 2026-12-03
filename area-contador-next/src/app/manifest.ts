import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/?source=pwa",
    name: "Olá, Contador",
    short_name: "Olá Contador",
    description: "Seu contador pessoal a um clique de distância. Atendimento contábil sob demanda e monitoramento fiscal contínuo.",
    // Quem instala é cliente acompanhando o atendimento: o app abre no login,
    // que leva direto à área de quem já está conectado.
    start_url: "/login?source=pwa",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#093726",
    lang: "pt-BR",
    categories: ["business", "finance", "productivity"],
    prefer_related_applications: false,
    icons: [
      {
        src: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-maskable-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    screenshots: [
      {
        src: "/screenshots/screen-mobile.png",
        sizes: "375x812",
        type: "image/png",
        form_factor: "narrow",
        label: "Atendimento contábil no celular",
      },
      {
        src: "/screenshots/screen-mobile-login.png",
        sizes: "750x1624",
        type: "image/png",
        form_factor: "narrow",
        label: "Área do cliente",
      },
      {
        src: "/screenshots/screen-desktop.png",
        sizes: "800x455",
        type: "image/png",
        form_factor: "wide",
        label: "Catálogo de serviços",
      },
    ],
    shortcuts: [
      {
        name: "Área do Cliente",
        short_name: "Atendimento",
        description: "Acessar seus atendimentos e falar com o contador",
        url: "/portal",
        icons: [{ src: "/icons/icon-192x192.png", sizes: "192x192" }],
      },
      {
        name: "Radar Fiscal",
        short_name: "Radar",
        description: "Consultar situação fiscal e pendências",
        url: "/radar",
        icons: [{ src: "/icons/icon-192x192.png", sizes: "192x192" }],
      },
      {
        name: "Contratar Atendimento",
        short_name: "Planos",
        description: "Resolver pendência ou contratar atendimento",
        url: "/precos",
        icons: [{ src: "/icons/icon-192x192.png", sizes: "192x192" }],
      },
    ],
  };
}
