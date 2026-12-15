/**
 * Analytics opcional (GA4) com consentimento explícito.
 *
 * - Nenhum script de terceiro é carregado antes do "Aceitar".
 * - A recusa fica salva e pode ser alterada pelo rodapé.
 * - Nenhum evento envia nome, e-mail, telefone, endereço ou texto livre.
 * - Sem GA_MEASUREMENT_ID configurado no servidor, o módulo não faz nada.
 */

const CONSENT_KEY = "ds_analytics_consent";
const SETTINGS_KEY = "ds_analytics_id";

export type Consent = "granted" | "denied" | null;
export type AnalyticsEvent =
  | "view_item"
  | "begin_checkout"
  | "add_payment_info"
  | "purchase"
  | "whatsapp_click"
  | "booking_lookup"
  | "review_submit"
  | "region_lookup"
  | "faq_open";

let measurementId = "";
let loaded = false;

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

function injectScript(id: string) {
  if (loaded || !id) return;
  loaded = true;
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    (window.dataLayer = window.dataLayer || []).push(arguments);
  };
  window.gtag("js", new Date());
  // Sem cookies de publicidade e sem envio de página com parâmetros sensíveis.
  window.gtag("config", id, { send_page_view: true, anonymize_ip: true, allow_google_signals: false, allow_ad_personalization_signals: false });
}

/** Lê o ID configurado no servidor e ativa o GA apenas com consentimento. */
export async function initAnalytics() {
  if (measurementId) { if (hasAnalytics()) injectScript(measurementId); return; }
  try {
    const response = await fetch("/api/settings");
    if (!response.ok) return;
    const data = await response.json();
    measurementId = String(data?.analytics?.measurementId || "");
    if (measurementId) localStorage.setItem(SETTINGS_KEY, measurementId);
    if (hasAnalytics()) injectScript(measurementId);
  } catch {
    /* analytics é opcional: falha silenciosa */
  }
}

export function setConsent(consent: "granted" | "denied") {
  try { localStorage.setItem(CONSENT_KEY, consent); } catch { /* modo privado */ }
  window.dispatchEvent(new CustomEvent("ds:consent", { detail: consent }));
  if (consent === "granted") {
    const stored = (() => { try { return localStorage.getItem(SETTINGS_KEY) || ""; } catch { return ""; } })();
    if (!measurementId && stored) measurementId = stored;
    if (measurementId) injectScript(measurementId);
    else void initAnalytics();
  }
}

/** Registra um evento sem dados pessoais. */
export function track(event: AnalyticsEvent, params: Record<string, string | number | boolean> = {}) {
  if (!hasAnalytics() || typeof window.gtag !== "function") return;
  window.gtag("event", event, params);
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/** Abre novamente o banner para o visitante mudar a escolha (rodapé). */
export function resetConsent() {
  try { localStorage.removeItem(CONSENT_KEY); } catch { /* modo privado */ }
  window.dispatchEvent(new CustomEvent("ds:consent", { detail: "reset" }));
}
