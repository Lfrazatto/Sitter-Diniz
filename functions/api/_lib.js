const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const SERVICES = {
  viagem: { title: "Visita domiciliar", priceCents: 4900, duration: 60 },
  pos: { title: "Pós-operatório", priceCents: 5400, duration: 60 },
  fluido: { title: "Fluído", priceCents: 2000, duration: 30 },
  banho: { title: "Banho", priceCents: 2000, duration: 60 },
  alimentacao: { title: "Alimentação e hidratação", priceCents: 2500, duration: 60 },
  higiene: { title: "Higiene e limpeza", priceCents: 2500, duration: 60 },
  carinho: { title: "Carinho e interação", priceCents: 2500, duration: 60 },
  passeios: { title: "Passeios e atividades", priceCents: 3500, duration: 60 },
  especiais: { title: "Cuidados especiais", priceCents: 4500, duration: 60 },
  residencia: { title: "Cuidados com a residência", priceCents: 2000, duration: 30 },
};

export const SERVICE_CATALOG = Object.entries(SERVICES).map(([id, service]) => ({ id, ...service }));

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers },
  });
}

export function error(message, status = 400) {
  return json({ error: message }, status);
}

export async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function now() {
  return new Date().toISOString();
}

export function randomToken(bytes = 24) {
  const data = new Uint8Array(bytes);
  crypto.getRandomValues(data);
  return [...data].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function normalizePhone(value) {
  return String(value || "").replace(/\D/g, "").slice(-13);
}

function base64UrlEncode(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(normalized);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function hmac(value, secret) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
}

async function timingSafeEqual(left, right) {
  if (left.length !== right.length) return false;
  let result = 0;
  for (let index = 0; index < left.length; index += 1) result |= left[index] ^ right[index];
  return result === 0;
}

export async function createAdminSession(secret) {
  const payload = `${Date.now()}.${randomToken(18)}`;
  const signature = base64UrlEncode(await hmac(payload, secret));
  return `${base64UrlEncode(encoder.encode(payload))}.${signature}`;
}

export function getCookie(request, name) {
  const header = request.headers.get("cookie") || "";
  const match = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

export async function isAdmin(request, env) {
  const session = getCookie(request, "diniz_admin");
  if (!session || !env.SESSION_SECRET) return false;
  const [encodedPayload, encodedSignature] = session.split(".");
  if (!encodedPayload || !encodedSignature) return false;
  try {
    const payload = decoder.decode(base64UrlDecode(encodedPayload));
    const [createdAt] = payload.split(".");
    if (!createdAt || Date.now() - Number(createdAt) > 12 * 60 * 60 * 1000) return false;
    const expected = await hmac(payload, env.SESSION_SECRET);
    return timingSafeEqual(expected, base64UrlDecode(encodedSignature));
  } catch {
    return false;
  }
}

export function adminCookie(value, maxAge = 43200) {
  return `diniz_admin=${encodeURIComponent(value)}; Max-Age=${maxAge}; Path=/; HttpOnly; Secure; SameSite=Lax`;
}

export function clearAdminCookie() {
  return "diniz_admin=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax";
}

async function encryptionKey(secret) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(secret));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

export async function encryptText(value, secret) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await encryptionKey(secret), encoder.encode(value)));
  return `${base64UrlEncode(iv)}.${base64UrlEncode(encrypted)}`;
}

export async function decryptText(value, secret) {
  const [ivText, encryptedText] = String(value || "").split(".");
  if (!ivText || !encryptedText) return null;
  try {
    const decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64UrlDecode(ivText) }, await encryptionKey(secret), base64UrlDecode(encryptedText));
    return decoder.decode(decrypted);
  } catch {
    return null;
  }
}

export async function privateSetting(env, key) {
  if (!env.DB || !env.DATA_ENCRYPTION_KEY) return null;
  const row = await env.DB.prepare("SELECT encrypted_value FROM private_settings WHERE key = ?1").bind(key).first();
  return row ? decryptText(row.encrypted_value, env.DATA_ENCRYPTION_KEY) : null;
}

export async function savePrivateSetting(env, key, value) {
  if (!env.DB || !env.DATA_ENCRYPTION_KEY) throw new Error("Banco ou chave de cifragem não configurados");
  const encrypted = await encryptText(value, env.DATA_ENCRYPTION_KEY);
  await env.DB.prepare("INSERT INTO private_settings (key, encrypted_value, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(key) DO UPDATE SET encrypted_value = excluded.encrypted_value, updated_at = excluded.updated_at").bind(key, encrypted, now()).run();
}

export async function configuredServices(env) {
  const raw = await privateSetting(env, "service_catalog");
  if (!raw) return SERVICES;
  try {
    const entries = JSON.parse(raw);
    const result = { ...SERVICES };
    for (const item of entries) {
      if (!SERVICES[item.id]) continue;
      const priceCents = Math.round(Number(item.priceCents));
      const duration = Math.round(Number(item.duration));
      if (priceCents >= 0 && priceCents <= 1000000 && [30, 60, 90, 120].includes(duration)) {
        result[item.id] = { title: SERVICES[item.id].title, priceCents, duration };
      }
    }
    return result;
  } catch {
    return SERVICES;
  }
}

export function paymentConfig(env) {
  const apiKey = String(env.ASAAS_API_KEY || "").trim();
  const sandbox = String(env.ASAAS_ENVIRONMENT || "sandbox").toLowerCase() !== "production";
  return { configured: Boolean(apiKey), apiKey, baseUrl: sandbox ? "https://api-sandbox.asaas.com" : "https://api.asaas.com", environment: sandbox ? "sandbox" : "production", webhookConfigured: Boolean(env.ASAAS_WEBHOOK_TOKEN) };
}

export async function asaasRequest(env, path, options = {}) {
  const config = paymentConfig(env);
  if (!config.configured) throw new Error("Gateway de pagamentos não configurado no servidor.");
  const response = await fetch(`${config.baseUrl}/v3${path}`, { ...options, headers: { accept: "application/json", "content-type": "application/json", access_token: config.apiKey, ...(options.headers || {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.errors?.map((item) => item.description).join("; ") || `Asaas respondeu HTTP ${response.status}`);
  return data;
}

export function paymentStatusFromAsaas(event, payment) {
  if (["PAYMENT_RECEIVED", "PAYMENT_CONFIRMED", "PAYMENT_APPROVED_BY_RISK_ANALYSIS"].includes(event) || ["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"].includes(payment?.status)) return "approved";
  if (["PAYMENT_OVERDUE", "PAYMENT_DELETED", "PAYMENT_BANK_SLIP_CANCELLED"].includes(event) || ["OVERDUE", "DELETED"].includes(payment?.status)) return "expired";
  if (["PAYMENT_REFUNDED", "PAYMENT_PARTIALLY_REFUNDED", "PAYMENT_REFUND_IN_PROGRESS"].includes(event)) return event === "PAYMENT_REFUNDED" ? "refunded" : "refund_pending";
  if (["PAYMENT_CREDIT_CARD_CAPTURE_REFUSED", "PAYMENT_REPROVED_BY_RISK_ANALYSIS", "PAYMENT_CHARGEBACK_REQUESTED"].includes(event) || ["REFUSED", "CHARGEBACK"].includes(payment?.status)) return "refused";
  if (["PAYMENT_CANCELLED"].includes(event) || payment?.status === "CANCELLED") return "cancelled";
  return "pending";
}

function tlv(tag, value) {
  const text = String(value);
  return `${tag}${String(text.length).padStart(2, "0")}${text}`;
}

function crc16(payload) {
  let crc = 0xffff;
  for (let index = 0; index < payload.length; index += 1) {
    crc ^= payload.charCodeAt(index) << 8;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function ascii(value, max) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 ]/g, "").toUpperCase().slice(0, max);
}

export function pixPayload({ key, amountCents, txid, receiverName = "MARIANA", city = "OSASCO" }) {
  const merchantAccount = tlv("00", "BR.GOV.BCB.PIX") + tlv("01", key);
  const additional = tlv("05", ascii(txid, 25) || "***");
  const body = tlv("00", "01") + tlv("01", "12") + tlv("26", merchantAccount) + tlv("52", "0000") + tlv("53", "986") + tlv("54", (amountCents / 100).toFixed(2)) + tlv("58", "BR") + tlv("59", ascii(receiverName, 25) || "MARIANA") + tlv("60", ascii(city, 15) || "OSASCO") + tlv("62", additional) + "6304";
  return body + crc16(body);
}

export function safeBooking(row) {
  if (!row) return null;
  return {
    code: row.code,
    customerName: row.customer_name,
    phone: row.phone,
    petName: row.pet_name,
    petType: row.pet_type,
    serviceLabel: row.service_label,
    appointmentDate: row.appointment_date,
    appointmentTime: row.appointment_time,
    totalCents: row.total_cents,
    depositCents: row.deposit_cents,
    status: row.status,
    paymentStatus: row.payment_status,
    createdAt: row.created_at,
    cancelledAt: row.cancelled_at,
  };
}

export function bookingCode() {
  return `DS-${randomToken(4).toUpperCase()}`;
}
