"use client";

import { useRef, useState } from "react";
import { Card, Input } from "@/components/ui/primitives";
import type { Endereco } from "@/lib/endereco";

// Campo obrigatório do primeiro envio do caso: sem endereço não sai nota fiscal.
export function EnderecoNota({ valor, onChange }: { valor: Endereco; onChange: (v: Endereco) => void }) {
  const [status, setStatus] = useState("");
  const atual = useRef(valor);
  atual.current = valor;
  const mudar = (campos: Partial<Endereco>) => {
    atual.current = { ...atual.current, ...campos };
    onChange(atual.current);
  };

  async function digitarCep(texto: string) {
    const d = texto.replace(/\D/g, "").slice(0, 8);
    mudar({ cep: d.replace(/(\d{5})(\d)/, "$1-$2") });
    if (d.length !== 8) return setStatus("");
    setStatus("Buscando endereço…");
    try {
      const res = await fetch(`https://viacep.com.br/ws/${d}/json/`);
      const data = await res.json();
      if (atual.current.cep.replace(/\D/g, "") !== d) return;
      if (!res.ok || data.erro) return setStatus("CEP não encontrado. Preencha à mão.");
      mudar({ endereco: data.logradouro || atual.current.endereco, bairro: data.bairro || atual.current.bairro, cidade: data.localidade || atual.current.cidade, estado: data.uf || atual.current.estado });
      setStatus("");
    } catch {
      setStatus("Não consegui buscar o CEP. Preencha à mão.");
    }
  }

  const campo = (rotulo: string, chave: keyof Endereco, flex: number, extra?: { placeholder?: string; autoComplete?: string; maxLength?: number }) => (
    <label style={{ flex: `${flex} 1 ${flex * 90}px`, display: "grid", gap: 4, fontSize: 13, fontWeight: 700 }}>
      {rotulo}
      <Input required value={valor[chave]} onChange={(e) => (chave === "cep" ? void digitarCep(e.target.value) : mudar({ [chave]: chave === "estado" ? e.target.value.toUpperCase() : e.target.value }))} {...extra} />
    </label>
  );

  return (
    <Card id="endereco-nota" style={{ padding: 18, display: "grid", gap: 12 }}>
      <div>
        <strong>Endereço para a nota fiscal (obrigatório)</strong>
        <p style={{ margin: "4px 0 0", fontSize: 13, opacity: 0.75 }}>Digite o CEP e o número. O restante preenchemos para você.</p>
        {status && <p style={{ margin: "4px 0 0", fontSize: 13 }}>{status}</p>}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {campo("CEP", "cep", 2, { placeholder: "00000-000", autoComplete: "postal-code" })}
        {campo("Número", "numero", 1, { placeholder: "123 ou S/N" })}
        {campo("Endereço", "endereco", 3, { autoComplete: "address-line1" })}
        {campo("Bairro", "bairro", 2)}
        {campo("Cidade", "cidade", 2, { autoComplete: "address-level2" })}
        {campo("UF", "estado", 1, { maxLength: 2 })}
      </div>
    </Card>
  );
}
