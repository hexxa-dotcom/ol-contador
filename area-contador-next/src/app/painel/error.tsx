"use client";

export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#FAF7F2" }}>
      <div style={{ maxWidth: 420, textAlign: "center", fontFamily: "system-ui, sans-serif", color: "#22312F" }}>
        <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>Algo não carregou direito</h1>
        <p style={{ margin: "0 0 18px", color: "#5A6B69", lineHeight: 1.5 }}>Foi só um tropeço. Tente de novo; se continuar, avise a equipe.</p>
        <button onClick={() => reset()} style={{ padding: "10px 22px", borderRadius: 999, border: "1px solid #0C5446", background: "#fff", color: "#0C5446", fontWeight: 600, cursor: "pointer" }}>
          Tentar de novo
        </button>
      </div>
    </div>
  );
}
