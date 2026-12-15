/**
 * Analytics opcional (GA4) com consentimento explícito e Consent Mode v2.
 *
 * - Nenhum script de terceiro é carregado antes do "Aceitar".
 * - Antes disso, o consentimento padrão é "denied" (analytics_storage,
 *   ad_storage, ad_user_data e ad_personalization), como manda o Consent Mode v2.
 * - A recusa fica salva e pode ser alterada pelo rodapé.
 * - Revogar apaga os cookies _ga* e volta o consentimento para "denied".
 * - Nenhum evento envia nome, e-mail, telefone, endereço ou texto livre.
 * - Sem GA_MEASUREMENT_ID configurado no servidor, o módulo não faz nada.
 */

const CONSENT_KEY = "ds_analytics_consent";
const SETTINGS_KEY = "ds_analytics_id";

export type Consent = "granted" | "denied" | null;
export type AnalyticsEvent =
  | "page_view"
  | "view_item"
  | "begin_checkout"
  | "add_shipping_info"
  | "add_payment_info"
  | "purchase"
  | "whatsapp_click"
  | "booking_lookup"
  | "review_submit"
  | "region_lookup"
  | "faq_open";

let measurementId = "";
let loaded = false;
let defaultsApplied = false;

export function getConsent(): Consent {
  try {
    const value = localStorage.getItem(CONSENT_KEY);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

export function hasAnalytics() {
  return Boolean(measurementId) && getConsent() === "granted";
}

/** Cria o dataLayer e registra o consentimento padrão "denied" (Consent Mode v2). */
function ensureDataLayer() {
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function gtag(..._args: unknown[]) {
    // eslint-disable-next-line prefer-rest-params
    (window.dataLayer = window.dataLayer || []).push(arguments);
  };
  if (!defaultsApplied) {
    defaultsApplied = true;
    window.gtag?.("consent", "default", {
      analytics_storage: "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      wait_for_update: 500,
    });
  }
}

function injectScript(id: string) {
  if (!id) return;
  ensureDataLayer();
  if (!loaded) {
    loaded = true;
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(script);
    window.gtag?.("js", new Date());
    window.gtag?.("config", id, {
      send_page_view: false,
      anonymize_ip: true,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
  }
  window.gtag?.("consent", "update", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
}

/** Carrega fora do caminho crítico da página. */
function defer(fn: () => void) {
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback;
  if (ric) ric(fn, { timeout: 1500 }); else window.setTimeout(fn, 0);
}

/** Remove os cookies de medição quando o visitante revoga o consentimento. */
function clearAnalyticsCookies() {
  const host = location.hostname;
  const domains = [host, `.${host}`, host.replace(/^www\./, ""), `.${host.replace(/^www\./, "")}`];
  for (const cookie of document.cookie.split(";")) {
    const name = cookie.split("=")[0].trim();
    if (!/^(_ga|_gid|_gat)/.test(name)) continue;
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/; domain=${domain}`;
    }
    document.cookie = `${name}=; Max-Age=0; path=/`;
  }
}

/** Lê o ID configurado no servidor e ativa o GA apenas com consentimento. */
export async function initAnalytics() {
  ensureDataLayer();
  if (!measurementId) {
    // VITE_GA_ID (build) tem prioridade; depois vale o GA_MEASUREMENT_ID do servidor.
    const buildId = String(window.__DS_GA_ID || "");
    if (buildId) measurementId = buildId;
  }
  if (measurementId) { if (hasAnalytics()) injectScript(measurementId); else warnIfMissing(); return; }
  try {
    const response = await fetch("/api/settings");
    if (!response.ok) return;
    const data = await response.json();
    measurementId = String(data?.analytics?.measurementId || "");
    if (measurementId) localStorage.setItem(SETTINGS_KEY, measurementId);
    if (hasAnalytics()) injectScript(measurementId);
    else warnIfMissing();
  } catch {
    warnIfMissing();
  }
}

let warned = false;
/** Sem ID configurado: nada é carregado; o aviso aparece só no console. */
function warnIfMissing() {
  if (warned || measurementId) return;
  warned = true;
  console.warn("[analytics] GA4 desativado: defina VITE_GA_ID (build) ou GA_MEASUREMENT_ID (servidor) para medir visitas.");
}

export function setConsent(consent: "granted" | "denied") {
  try { localStorage.setItem(CONSENT_KEY, consent); } catch { /* modo privado */ }
  ensureDataLayer();
  if (consent === "granted") {
    const stored = (() => { try { return localStorage.getItem(SETTINGS_KEY) || ""; } catch { return ""; } })();
    if (!measurementId) measurementId = String(window.__DS_GA_ID || stored || "");
    if (measurementId) defer(() => injectScript(measurementId));
    else void initAnalytics();
  } else {
    clearAnalyticsCookies();
    window.gtag?.("consent", "update", {
      analytics_storage: "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
  }
  window.dispatchEvent(new CustomEvent("ds:consent", { detail: consent }));
}

/** Registra um evento sem dados pessoais. */
export function track(event: AnalyticsEvent, params: Record<string, string | number | boolean> = {}) {
  if (!hasAnalytics() || typeof window.gtag !== "function") return;
  window.gtag?.("event", event, params);
}

/** page_view manual: o SPA troca de rota sem recarregar a página. */
export function trackPageView(path: string) {
  if (!hasAnalytics() || typeof window.gtag !== "function") return;
  window.gtag?.("event", "page_view", {
    page_path: path,
    page_location: `${location.origin}${path}`,
    page_title: document.title,
  });
}

declare global {
  interface Window {
    __DS_GA_ID?: string;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/** Reabre o banner para o visitante mudar a escolha (rodapé). */
export function resetConsent() {
  try { localStorage.removeItem(CONSENT_KEY); } catch { /* modo privado */ }
  setConsentPanelOpen(true);
  window.dispatchEvent(new CustomEvent("ds:consent", { detail: "reset" }));
}

/* Estado compartilhado do painel de preferências (rodapé ↔ banner). */
const panelListeners = new Set<() => void>();
let panelOpen = false;

export function subscribeConsentPanel(listener: () => void) {
  panelListeners.add(listener);
  return () => { panelListeners.delete(listener); };
}

export function isConsentPanelOpen() {
  return panelOpen;
}

export function setConsentPanelOpen(open: boolean) {
  panelOpen = open;
  for (const listener of panelListeners) listener();
}
