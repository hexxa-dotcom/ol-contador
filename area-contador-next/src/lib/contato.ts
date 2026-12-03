// Contato público da Olá, Contador. Ela não tem número próprio: atende pelo
// WhatsApp da Hexx, a empresa responsável pelo serviço. Fica fora de
// componente "use client" pra páginas do servidor e e-mails também usarem.
export const HEXX_WHATSAPP_NUMERO = "5547984935695";
export const HEXX_WHATSAPP_VISIVEL = "(47) 98493-5695";

export function linkWhatsApp(mensagem: string) {
  return `https://wa.me/${HEXX_WHATSAPP_NUMERO}?text=${encodeURIComponent(mensagem)}`;
}

export const HEXX_SITE = "https://hexxdigital.com.br/?utm_source=olacontador&utm_medium=site";
