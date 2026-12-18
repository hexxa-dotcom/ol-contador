import "../site.css";
import { redirect } from "next/navigation";
import { AreaCliente } from "@/components/area-cliente";
import { carregarAreaCliente } from "@/lib/area-cliente";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sua área", robots: "noindex" };

export default async function PortalPage() {
  const supabase = await createClient();
  if (!supabase) redirect("/login");

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (claimsError || !userId) redirect("/login");

  const { data: client, error: clientError } = await supabase.from("clientes").select("id").eq("user_id", userId).maybeSingle();
  if (clientError || !client) redirect("/login?erro=acesso");

  const dados = await carregarAreaCliente(supabase, client.id);

  return <AreaCliente dados={dados} />;
}
