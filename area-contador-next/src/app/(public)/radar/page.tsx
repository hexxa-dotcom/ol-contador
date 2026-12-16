import { permanentRedirect } from "next/navigation";

// O Radar Fiscal foi desligado do site em 16/12/2026. O código das consultas
// continua no painel do escritório; a página pública leva aos preços.
export default function RadarPage() {
  permanentRedirect("/precos");
}
