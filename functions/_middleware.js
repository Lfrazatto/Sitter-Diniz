/**
 * Cabeçalhos de segurança aplicados a todas as respostas (páginas e APIs).
 * CSP restrita: só o próprio site executa scripts, fontes do Google, CEP via ViaCEP
 * e navegação para o checkout da InfinitePay/WhatsApp.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'sha256-2SdXruISJpIfwDKUy3gkGjpp05R4iwYxCnEicYzHhDY='",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  "connect-src 'self' https://viacep.com.br",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "upgrade-insecure-requests",
].join("; ");

const SECURITY_HEADERS = {
  "content-security-policy": CSP,
  "strict-transport-security": "max-age=31536000; includeSubDomains; preload",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "cross-origin-opener-policy": "same-origin",
  "x-xss-protection": "0",
};

export async function onRequest(context) {
  const response = await context.next();
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
  const url = new URL(context.request.url);
  if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/api/platform/")) {
    // Arquivos com hash no nome podem ficar em cache longo; o HTML continua sem cache.
    headers.set("cache-control", "public, max-age=31536000, immutable");
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
