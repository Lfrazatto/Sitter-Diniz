/** URL pública do site (canonical, sitemap, links de pagamento e e-mails). */
export function siteUrl(env) {
  const raw = String(env?.PUBLIC_SITE_URL || env?.PRIMARY_DOMAIN || "").trim().replace(/\/$/, "");
  return /^https?:\/\//.test(raw) ? raw : "https://pet-amor.pages.dev";
}
