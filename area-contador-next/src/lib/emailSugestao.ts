// Erros de digitação mais comuns no domínio do e-mail. Um e-mail errado no
// checkout faz a pessoa pagar e não receber nenhum aviso.
const DOMINIOS: Record<string, string> = {
  "gmai.com": "gmail.com", "gmial.com": "gmail.com", "gmal.com": "gmail.com", "gamil.com": "gmail.com", "gnail.com": "gmail.com",
  "gmail.co": "gmail.com", "gmail.cm": "gmail.com", "gmail.com.br": "gmail.com", "gmaill.com": "gmail.com",
  "hotmai.com": "hotmail.com", "hotmial.com": "hotmail.com", "hotmal.com": "hotmail.com", "hotmail.co": "hotmail.com",
  "outlok.com": "outlook.com", "outloo.com": "outlook.com", "outlook.co": "outlook.com",
  "yaho.com": "yahoo.com", "yaho.com.br": "yahoo.com.br", "icloud.co": "icloud.com",
};

export function sugerirEmail(email: string): string | null {
  const [usuario, dominio, ...resto] = email.trim().toLowerCase().split("@");
  if (!usuario || !dominio || resto.length) return null;
  const finalCorrigido = dominio.replace(/\.(con|cmo|ocm|comm|vom)(?=$|\.br$)/, ".com");
  const certo = DOMINIOS[finalCorrigido] || (finalCorrigido !== dominio ? finalCorrigido : null);
  return certo ? `${usuario}@${certo}` : null;
}
