/**
 * Cabeçalhos de segurança aplicados a todas as respostas (páginas e APIs).
 * CSP restrita: só o próprio site executa scripts, fontes do Google, CEP via ViaCEP
 * e navegação para o checkout da InfinitePay/WhatsApp.
 *
 * As rotas do SPA são servidas aqui diretamente. O rewrite do _redirects para
 * /index.html não funciona quando um Function atende a rota: o Pages responde
 * 308 para "/" e perde o caminho pedido. Servindo o arquivo com status 200,
 * a URL é preservada e o wouter renderiza a página correta.
 */
import { SERVICE_SEO, applyServiceHead } from "./api/_serviceSeo.js";
import { applyRouteHead } from "./api/_routeSeo.js";

const CSP = [
  "default-src 'self'",
  "script-src 'self' https://www.googletagmanager.com 'sha256-2SdXruISpIfwDKUy3gkGjpp05R4iwYxCnEicYzHhDY=' 'sha256-bhi65/YuE9L0h+CKGely3zXF2/wm3G79ZEaKscQTEzk='",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob: https://www.google-analytics.com",
  "connect-src 'self' https://viacep.com.br https://www.google-analytics.com https://region1.google-analytics.com",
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

/** Rotas atendidas pela aplicação React (todas as URLs ficam preservadas). */
const SPA_ROUTES = new Set([
  "/agendar",
  "/servicos",
  "/avaliacoes",
  "/sobre-a-mariana",
  "/bairros",
  "/meus-agendamentos",
  "/pagamento/retorno",
  "/politica-de-privacidade",
  "/termos-de-uso",
  "/admin",
]);

function normalize(pathname) {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

function isSpaRoute(pathname) {
  const path = normalize(pathname);
  return path === "/" || SPA_ROUTES.has(path) || path.startsWith("/admin/") || path.startsWith("/servicos/") || path.startsWith("/bairros/");
}

async function serveAsset(context, path, contentType, status = 200) {
  const url = new URL(context.request.url);
  const asset = await context.env.ASSETS.fetch(new URL(path, url));
  const headers = new Headers(asset.headers);
  headers.set("content-type", contentType);
  headers.delete("cache-control");
  headers.set("cache-control", "public, max-age=0, must-revalidate");
  return { asset, headers };
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const method = context.request.method;

  // Domínio próprio: quando PRIMARY_DOMAIN estiver configurado (ex.:
  // "dinizsitter.com.br"), o endereço .pages.dev redireciona em 301
  // preservando caminho e query. As APIs continuam respondendo em ambos os
  // domínios para não quebrar webhooks da InfinitePay já cadastrados.
  const primaryDomain = String(context.env?.PRIMARY_DOMAIN || "").trim().replace(/^https?:\/\//, "").replace(/\/$/, "");
  if (primaryDomain && url.hostname !== primaryDomain && url.hostname.endsWith(".pages.dev") && !url.pathname.startsWith("/api/")) {
    return Response.redirect(`https://${primaryDomain}${url.pathname}${url.search}`, 301);
  }

  if ((method === "GET" || method === "HEAD") && isSpaRoute(url.pathname)) {
    const { asset, headers } = await serveAsset(context, "/index.html", "text/html; charset=utf-8");
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
    const path = normalize(url.pathname);
    const slug = path.replace(/^\/servicos\//, "");
    if (path.startsWith("/servicos/") && SERVICE_SEO[slug]) {
      const html = applyServiceHead(await asset.text(), slug, context.env);
      return new Response(method === "HEAD" ? null : html, { status: 200, headers });
    }
    // Rotas públicas (serviços, avaliações, sobre, bairros) já saem com o head certo.
    if (!path.startsWith("/admin") && path !== "/agendar" && path !== "/meus-agendamentos" && path !== "/pagamento/retorno") {
      const html = applyRouteHead(await asset.text(), path, context.env);
      if (html) return new Response(method === "HEAD" ? null : html, { status: 200, headers });
    }
    return new Response(method === "HEAD" ? null : asset.body, { status: 200, headers });
  }

  // O arquivo de configuração da plataforma é estático: não deve cair no 404 de /api.
  if (method === "GET" && url.pathname === "/api/platform/config.js") {
    const { asset, headers } = await serveAsset(context, "/api/platform/config.js", "application/javascript; charset=utf-8");
    headers.set("cache-control", "no-cache");
    return new Response(asset.body, { status: 200, headers });
  }

  const response = await context.next();
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
  if (url.pathname.startsWith("/assets/")) {
    // Arquivos com hash no nome podem ficar em cache longo; o HTML continua sem cache.
    headers.set("cache-control", "public, max-age=31536000, immutable");
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
