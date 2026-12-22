import { Suspense } from "react";
import { AgendarClient } from "../agendar-client";

export const metadata = { title: "Marcar conversa com o contador", robots: "noindex" };

export default function MarcarConversaPage() {
  return (
    <Suspense fallback={null}>
      <AgendarClient conversa />
    </Suspense>
  );
}
