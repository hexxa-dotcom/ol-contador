// Funções que usam IA e o catálogo de modelos do OpenRouter para o painel.
export type FuncaoIa = "site" | "copiloto" | "documentos";

export const MODELO_PADRAO = "anthropic/claude-haiku-5.5";

export const FUNCOES_IA: { id: FuncaoIa; label: string; nota: string }[] = [
  { id: "site", label: "Chat do site", nota: "Responde os visitantes. Aceita modelos gratuitos, que têm limite diário." },
  { id: "copiloto", label: "Copiloto e relatórios", nota: "Vê dados de clientes: só modelos pagos, sem guardar o conteúdo." },
  { id: "documentos", label: "Leitura de documentos", nota: "Precisa ler imagens. Vê dados de clientes: só modelos pagos." },
];

export type ModeloIa = { id: string; nome: string; gratis: boolean; imagem: boolean; entrada: number; saida: number };

type ModeloBruto = {
  id: string;
  name?: string;
  pricing?: { prompt?: string; completion?: string };
  architecture?: { input_modalities?: string[]; output_modalities?: string[] };
};

// Lista pública do OpenRouter (não usa chave). Preços em US$ por milhão de tokens.
export async function listarModelos(): Promise<ModeloIa[]> {
  try {
    const res = await fetch("https://openrouter.ai/api/v1/models", { next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return [];
    const { data } = (await res.json()) as { data?: ModeloBruto[] };
    return (data || [])
      .filter((m) => !m.id.startsWith("~") && m.architecture?.output_modalities?.join() === "text")
      .map((m) => ({
        id: m.id,
        nome: m.name || m.id,
        gratis: m.id.endsWith(":free"),
        imagem: Boolean(m.architecture?.input_modalities?.includes("image")),
        entrada: Number(m.pricing?.prompt || 0) * 1_000_000,
        saida: Number(m.pricing?.completion || 0) * 1_000_000,
      }))
      .filter((m) => m.entrada >= 0 && m.saida >= 0)
      .sort((a, b) => a.nome.localeCompare(b.nome));
  } catch {
    return [];
  }
}

export function modeloPermitido(funcao: FuncaoIa, modelo: string): boolean {
  if (!/^[a-z0-9._-]+\/[a-z0-9._:-]+$/i.test(modelo) || modelo.length > 120) return false;
  return funcao === "site" || !modelo.endsWith(":free");
}
