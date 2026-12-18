"use server";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { mascaraCpfCnpj, somenteDigitos } from "@/lib/documento";
import type { Database } from "@/lib/supabase/database.types";

// Entrada sem senha do cliente: ele digita o que lembrar (e-mail, CPF/CNPJ ou
// protocolo do atendimento) e o acesso vai sempre para o e-mail cadastrado.
// O protocolo ou o CPF sozinhos nunca abrem a conta: eles só servem para
// achar o e-mail, e quem entra precisa do link ou do código que chega lá.

async function emailDoIdentificador(identificador: string): Promise<string | null> {
  const valor = identificador.trim();
  if (!valor) return null;
  if (valor.includes("@")) return valor.toLowerCase();

  const admin = adminClient();
  if (!admin) return null;

  let clienteId: string | null = null;
  const protocolo = valor.toUpperCase().replace(/\s+/g, "").match(/^OC-?(E|AG)0*(\d+)$/);
  if (protocolo) {
    const id = Number(protocolo[2]);
    const tabela = protocolo[1] === "E" ? "atendimentos_express" : "agendamentos";
    const { data } = await admin.from(tabela).select("cliente_ref").eq("id", id).maybeSingle();
    clienteId = (data as { cliente_ref?: string | null } | null)?.cliente_ref ?? null;
    if (!clienteId) return null;
    const { data: cliente } = await admin.from("clientes").select("email").eq("id", clienteId).maybeSingle();
    return cliente?.email?.trim().toLowerCase() || null;
  }

  const digitos = somenteDigitos(valor);
  if (digitos.length === 11 || digitos.length === 14) {
    const { data } = await admin
      .from("clientes")
      .select("email")
      .in("cpf", [digitos, mascaraCpfCnpj(digitos)])
      .not("email", "is", null)
      .limit(1);
    return data?.[0]?.email?.trim().toLowerCase() || null;
  }
  return null;
}

function mascararEmail(email: string) {
  const [usuario, dominio = ""] = email.split("@");
  const inicio = usuario.slice(0, Math.min(2, usuario.length));
  return `${inicio}${"•".repeat(Math.max(3, usuario.length - inicio.length))}@${dominio}`;
}

// A conta de acesso nasce quando o pagamento confirma (lib/pagamento.ts). Se
// essa criação falhou, o cliente pagou e nunca recebia o código, porque o
// envio não cria conta. Aqui ela é criada na hora, mas só para quem tem
// pagamento confirmado: lead que não pagou continua sem área.
async function garantirContaDeQuemPagou(email: string) {
  const admin = adminClient();
  if (!admin) return;
  const { data: cliente } = await admin.from("clientes").select("id,user_id").eq("email", email).limit(1).maybeSingle();
  if (!cliente || cliente.user_id) return;
  const { data: pago } = await admin.from("cobrancas").select("id").eq("cliente_ref", cliente.id).eq("status", "paid").limit(1).maybeSingle();
  if (!pago) return;
  const { data: novo, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (novo?.user) {
    await admin.from("clientes").update({ user_id: novo.user.id }).eq("id", cliente.id);
  } else if (error) {
    console.error("conta do cliente não criada na entrada:", error.message);
  }
}

export async function enviarAcesso(identificador: string) {
  const email = await emailDoIdentificador(identificador);
  if (!email) {
    return { ok: false as const, message: "Não achamos esse CPF. Tente o e-mail que você usou ao contratar." };
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return { ok: false as const, message: "A conexão segura ainda não foi configurada." };

  await garantirContaDeQuemPagou(email);

  const supabase = createSupabaseClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  // shouldCreateUser:false: só quem já é cliente recebe acesso.
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
  if (error && /rate limit|security purposes/i.test(error.message)) {
    return { ok: false as const, message: "Acabamos de enviar um acesso. Espere um minuto e veja seu e-mail (e a caixa de spam)." };
  }
  // Conta inexistente também cai aqui: a mensagem não confirma nada além do e-mail mascarado.
  return { ok: true as const, destino: identificador.includes("@") ? email : mascararEmail(email) };
}

export async function confirmarCodigo(identificador: string, codigo: string) {
  const token = somenteDigitos(codigo);
  if (token.length < 6) return { ok: false as const, message: "Digite o código completo que chegou no e-mail." };
  const email = await emailDoIdentificador(identificador);
  const supabase = await createClient();
  if (!email || !supabase) return { ok: false as const, message: "Código inválido ou expirado. Peça um novo." };
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) return { ok: false as const, message: "Código inválido ou expirado. Peça um novo." };
  return { ok: true as const };
}
