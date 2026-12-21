import { privateSetting, savePrivateSetting } from "./_lib.js";

export const GMAIL_RECIPIENT = "dinizsitter@gmail.com";

const ALLOWED_EVENTS = new Set([
  "new_booking",
  "booking_confirmed",
  "booking_cancelled",
  "booking_changed",
  "payment_confirmed",
  "payment_pending",
  "payment_failed",
  "refund_requested",
  "payment_refunded",
  "refund_reminder_24h",
  "refund_reminder_72h",
  "test_email",
]);

const encoder = new TextEncoder();

export function validateGmailRelayUrl(value) {
  try {
    const url = new URL(String(value || "").trim());
    return url.protocol === "https:"
      && url.hostname === "script.google.com"
      && !url.port
      && !url.username
      && !url.password
      && !url.search
      && !url.hash
      && /^\/macros\/s\/[A-Za-z0-9_-]{20,200}\/exec\/?$/.test(url.pathname);
  } catch {
    return false;
  }
}

export function validateGmailRelaySettings(url, secret) {
  const key = String(secret || "").trim();
  return validateGmailRelayUrl(url) && /^[A-Za-z0-9_-]{32,256}$/.test(key);
}

export async function getGmailRelayConfig(env) {
  const raw = await privateSetting(env, "gmail_relay_config");
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (!validateGmailRelaySettings(value?.url, value?.secret)) return null;
    return { url: String(value.url).trim(), secret: String(value.secret).trim() };
  } catch {
    return null;
  }
}

export async function gmailRelayStatus(env) {
  const config = await getGmailRelayConfig(env);
  return { configured: Boolean(config), recipient: GMAIL_RECIPIENT };
}

export async function saveGmailRelayConfig(env, url, secret) {
  const normalizedUrl = String(url || "").trim();
  const normalizedSecret = String(secret || "").trim();
  if (!validateGmailRelaySettings(normalizedUrl, normalizedSecret)) {
    throw new Error("Informe o URL /exec do Apps Script e uma chave compartilhada válida (32 a 256 caracteres). ");
  }
  await savePrivateSetting(env, "gmail_relay_config", JSON.stringify({ url: normalizedUrl, secret: normalizedSecret }));
}

export async function clearGmailRelayConfig(env) {
  await savePrivateSetting(env, "gmail_relay_config", JSON.stringify({ url: "", secret: "" }));
}

function base64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export async function signGmailRelayPayload(secret, payload) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(String(secret)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(String(payload)));
  return base64Url(new Uint8Array(signature));
}

export async function sendGmailRelay(env, { id, eventType, subject, html }) {
  const config = await getGmailRelayConfig(env);
  if (!config) throw new Error("A ponte Gmail ainda não está configurada.");
  if (!ALLOWED_EVENTS.has(String(eventType))) throw new Error("Tipo de notificação não permitido pela ponte Gmail.");
  const cleanSubject = String(subject || "").replace(/[\r\n\u0000-\u001f]/g, " ").trim();
  const htmlBody = String(html || "");
  if (!cleanSubject || cleanSubject.length > 160 || !htmlBody || htmlBody.length > 45000) {
    throw new Error("Conteúdo da notificação inválido para envio.");
  }
  const payload = JSON.stringify({
    id: String(id || "").slice(0, 80),
    eventType: String(eventType),
    timestamp: Date.now(),
    recipient: GMAIL_RECIPIENT,
    subject: cleanSubject,
    html: htmlBody,
  });
  const signature = await signGmailRelayPayload(config.secret, payload);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(config.url, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ payload, signature }),
      signal: controller.signal,
      redirect: "follow",
    });
    const text = await response.text();
    let result = null;
    try { result = text ? JSON.parse(text) : null; } catch { /* resposta inválida tratada abaixo */ }
    if (!response.ok || result?.ok !== true) {
      const message = String(result?.error || `Apps Script retornou HTTP ${response.status}`).slice(0, 180);
      const cause = new Error(message);
      cause.httpStatus = response.status;
      throw cause;
    }
    return { id: String(result.id || id || ""), duplicate: result.duplicate === true };
  } catch (cause) {
    if (cause?.name === "AbortError") throw new Error("Tempo esgotado ao contatar o Apps Script.");
    throw cause;
  } finally {
    clearTimeout(timeout);
  }
}

export async function sendGmailTest(env) {
  const id = `test_${crypto.randomUUID()}`;
  return sendGmailRelay(env, {
    id,
    eventType: "test_email",
    subject: "[TESTE] Diniz Sitter — notificações pelo Gmail",
    html: "<!doctype html><html lang=\"pt-BR\"><body><h1>Integração Gmail ativa</h1><p>Este é um teste solicitado no painel administrativo da Diniz Sitter. Nenhuma reserva ou pagamento foi criado ou alterado.</p></body></html>",
  });
}
