// Contato público da Olá, Contador. Ela não tem número próprio: atende pelo
// WhatsApp da Hexx (o número geral de atendimento, com a Clara), a empresa responsável pelo serviço. Fica fora de
// componente "use client" pra páginas do servidor e e-mails também usarem.
export const HEXX_WHATSAPP_NUMERO = "5547988647305";
export const HEXX_WHATSAPP_VISIVEL = "(47) 98864-7305";

export function linkWhatsApp(mensagem: string) {
  return `https://wa.me/${HEXX_WHATSAPP_NUMERO}?text=${encodeURIComponent(mensagem)}`;
}

// Caixa da Olá: chega encaminhada para o Gmail da equipe (ImprovMX, só recebimento).
export const OLA_EMAIL = "ola@olacontador.com.br";

export const HEXX_SITE = "https://hexxdigital.com.br/?utm_source=olacontador&utm_medium=site";
