"use client";

// Escolha do modelo do OpenRouter para cada função (Configurações > Chaves de API).
import type { FuncaoIa, ModeloIa } from "@/lib/modelosIa";

export type ModelosIaPainel = {
  funcoes: { id: FuncaoIa; label: string; nota: string }[];
  padrao: string;
  escolhidos: Partial<Record<FuncaoIa, string>>;
  catalogo: ModeloIa[];
};

const MODELOS_SUGERIDOS = ["deepseek/deepseek-v4.1-flash-1214", "openai/gpt-6-luna", "anthropic/claude-haiku-5.5", "anthropic/claude-sonnet-5.5", "openai/gpt-oss-120b", "google/gemma-4-31b-it"];

export function ModelosIaCard({ dados, onEscolher }: { dados: ModelosIaPainel; onEscolher: (funcao: string, modelo: string) => void }) {
  const preco = (m: ModeloIa) =>
    m.gratis ? "grátis" : `US$ ${m.entrada.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} / ${m.saida.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} por milhão`;
  return (
    <div className="settings-item-list">
      <strong>Modelo de cada função (OpenRouter)</strong>
      {!dados.catalogo.length && <small className="muted">Não consegui carregar a lista do OpenRouter agora. Recarregue a página em instantes.</small>}
      {dados.funcoes.map((funcao) => {
        const lista = dados.catalogo.filter((m) => (funcao.id === "site" || !m.gratis) && (funcao.id !== "documentos" || m.imagem));
        const atual = dados.escolhidos[funcao.id] || "";
        const opcao = (m: ModeloIa) => <option key={m.id} value={m.id}>{`${m.nome} · ${preco(m)}`}</option>;
        const sugeridos = lista.filter((m) => MODELOS_SUGERIDOS.includes(m.id));
        const gratuitos = lista.filter((m) => m.gratis);
        return (
          <label className="modelo-ia" key={funcao.id}>
            <strong>{funcao.label}</strong>
            <small className="muted">{funcao.nota}</small>
            <select value={atual} onChange={(event) => onEscolher(funcao.id, event.target.value)}>
              <option value="">{`Padrão (${dados.padrao})`}</option>
              {atual && !lista.some((m) => m.id === atual) && <option value={atual}>{atual}</option>}
              {sugeridos.length > 0 && <optgroup label="Sugeridos">{sugeridos.map(opcao)}</optgroup>}
              {gratuitos.length > 0 && <optgroup label="Gratuitos">{gratuitos.map(opcao)}</optgroup>}
              <optgroup label="Todos">{lista.filter((m) => !m.gratis).map(opcao)}</optgroup>
            </select>
          </label>
        );
      })}
      <small className="muted">Se o modelo escolhido falhar, o sistema responde com o modelo padrão usando a chave principal.</small>
    </div>
  );
}
