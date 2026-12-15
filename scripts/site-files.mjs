// Gera sitemap.xml e robots.txt a partir das páginas reais do site.
// SITE_URL vem de VITE_SITE_URL no build (Cloudflare Pages) ou do padrão atual.
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

export const BASE_PATHS = ["/", "/servicos", "/avaliacoes", "/sobre-a-mariana", "/meus-agendamentos", "/politica-de-privacidade", "/termos-de-uso", "/bairros"];

export function sitePaths() {
  const services = [...read("client/src/lib/servicesContent.ts").matchAll(/slug:\s*"([^"]+)"/g)].map((match) => `/servicos/${match[1]}`);
  const neighborhoods = [...read("client/src/lib/neighborhoods.ts").matchAll(/slug:\s*"([^"]+)"/g)].map((match) => `/bairros/${match[1]}`);
  return [...new Set([...BASE_PATHS, ...services, ...neighborhoods])];
}

export function resolveSiteUrl(value = process.env.VITE_SITE_URL) {
  const raw = String(value || "").trim().replace(/\/+$/, "");
  return /^https?:\/\//.test(raw) ? raw : "https://pet-amor.pages.dev";
}

export function sitemapXml(siteUrl = resolveSiteUrl(), today = new Date().toISOString().slice(0, 10)) {
  const priority = (path) => (path === "/" ? "1.0" : path.startsWith("/servicos") ? "0.8" : path === "/meus-agendamentos" ? "0.4" : "0.6");
  const urls = sitePaths().map((path) => `  <url><loc>${siteUrl}${path === "/" ? "/" : path}</loc><lastmod>${today}</lastmod><priority>${priority(path)}</priority></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function robotsTxt(siteUrl = resolveSiteUrl()) {
  return `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /pagamento/retorno\nDisallow: /404\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
}
