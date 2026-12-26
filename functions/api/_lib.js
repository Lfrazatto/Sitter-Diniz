import { DEFAULT_TRAVEL_FEE_CENTS, PACKAGE_PRICES_CENTS, normalizeCommercialPricing } from "../../shared/commercialPricing.js";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

// Serviços arquivados continuam no mapa para que reservas antigas sigam legíveis,
// mas não aparecem para novos agendamentos.
export const ARCHIVED_SERVICES = new Set(["alimentacao"]);

export const SERVICES = {
  viagem: { title: "Visita domiciliar", priceCents: 4900, duration: 60 },
  pos: { title: "Cuidados pós-operatórios", priceCents: 5400, duration: 60 },
  fluido: { title: "Fluidoterapia", priceCents: 6000, duration: 30 },
  banho: { title: "Banho simples", priceCents: 4000, duration: 60 },
  alimentacao: { title: "Alimentação e hidratação", priceCents: 2500, duration: 60 },
  higiene: { title: "Higiene e limpeza", priceCents: 2500, duration: 60 },
  passeios: { title: "Passeios e atividades", priceCents: 4000, duration: 60 },
  especiais: { title: "Cuidados especiais", priceCents: 4500, duration: 60 },
};

export const SERVICE_CATALOG = Object.entries(SERVICES).filter(([id]) => !ARCHIVED_SERVICES.has(id)).map(([id, service]) => ({ id, ...service }));

const CUSTOM_SERVICE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const HOLD_MINUTES = 30;
export const MAX_TIMES_PER_BOOKING = 6;

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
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

export async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(String(value)));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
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

/* ------------------------------------------------------------------ *
 * Segurança: limite de tentativas, IP do cliente e auditoria
 * ------------------------------------------------------------------ */

const securitySchemaReady = new WeakMap();

/** Tabela de rate limit e índices auxiliares, criados de forma idempotente. */
export async function ensureSecuritySchema(env) {
  if (!env?.DB) return false;
  const cached = securitySchemaReady.get(env.DB);
  if (cached) return cached;
  const pending = (async () => {
    await env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL DEFAULT 0, window_start INTEGER NOT NULL, blocked_until INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)",
    ).run();
    for (const statement of [
      "CREATE INDEX IF NOT EXISTS idx_bookings_date_status ON bookings (appointment_date, status)",
      "CREATE INDEX IF NOT EXISTS idx_bookings_created ON bookings (created_at)",
      "CREATE INDEX IF NOT EXISTS idx_payment_transactions_booking ON payment_transactions (booking_code)",
      "CREATE INDEX IF NOT EXISTS idx_notification_events_status ON notification_events (status, attempts)",
    ]) {
      try { await env.DB.prepare(statement).run(); } catch { /* índice já existe */ }
    }
    // Registro de acessos: hash do IP (nunca o IP em texto) para auditoria.
    try {
      await env.DB.prepare("ALTER TABLE admin_audit ADD COLUMN ip_hash TEXT").run();
    } catch { /* coluna já existe */ }
    return true;
  })().catch(() => {
    securitySchemaReady.delete(env.DB);
    return false;
  });
  securitySchemaReady.set(env.DB, pending);
  return pending;
}

export function clientIp(request) {
  const header = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown";
  return String(header).split(",")[0].trim().slice(0, 60) || "unknown";
}

/**
 * Contador de tentativas por chave. O bloqueio cresce de forma progressiva
 * (1 min, 2 min, 4 min... até 1 hora) para conter força bruta sem travar a dona.
 */
export async function rateLimit(env, key, { limit = 5, windowMs = 15 * 60000, blockMs = 60000 } = {}) {
  if (!env?.DB) return { allowed: true, remaining: limit, retryAfter: 0 };
  try {
    await ensureSecuritySchema(env);
    const nowMs = Date.now();
    const row = await env.DB.prepare("SELECT count, window_start, blocked_until FROM rate_limits WHERE key = ?1").bind(key).first();
    if (row && Number(row.blocked_until) > nowMs) {
      return { allowed: false, remaining: 0, retryAfter: Math.ceil((Number(row.blocked_until) - nowMs) / 1000) };
    }
    let count = 1;
    let windowStart = nowMs;
    if (row && nowMs - Number(row.window_start) < windowMs) {
      count = Number(row.count) + 1;
      windowStart = Number(row.window_start);
    }
    let blockedUntil = 0;
    if (count > limit) {
      const wait = Math.min(blockMs * 2 ** Math.min(count - limit - 1, 6), 3600000);
      blockedUntil = nowMs + wait;
    }
    await env.DB.prepare(
      "INSERT INTO rate_limits (key, count, window_start, blocked_until, updated_at) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(key) DO UPDATE SET count = excluded.count, window_start = excluded.window_start, blocked_until = excluded.blocked_until, updated_at = excluded.updated_at",
    )
      .bind(key, count, windowStart, blockedUntil, new Date(nowMs).toISOString())
      .run();
    return { allowed: count <= limit, remaining: Math.max(0, limit - count), retryAfter: blockedUntil ? Math.ceil((blockedUntil - nowMs) / 1000) : 0 };
  } catch {
    return { allowed: true, remaining: limit, retryAfter: 0 };
  }
}

export async function clearRateLimit(env, key) {
  try { await env.DB.prepare("DELETE FROM rate_limits WHERE key = ?1").bind(key).run(); } catch { /* sem banco */ }
}

export async function auditLog(env, action, bookingCode = null, request = null) {
  try {
    // O IP é guardado como hash: serve para investigar acessos sem expor o endereço.
    let ipHash = null;
    if (request) {
      const ip = clientIp(request) || "desconhecido";
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
      ipHash = [...new Uint8Array(digest).slice(0, 8)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    }
    try {
      await env.DB.prepare("INSERT INTO admin_audit (id, action, booking_code, created_at, ip_hash) VALUES (?1, ?2, ?3, ?4, ?5)")
        .bind(crypto.randomUUID(), String(action).slice(0, 80), bookingCode ? String(bookingCode).slice(0, 40) : null, now(), ipHash)
        .run();
    } catch {
      await env.DB.prepare("INSERT INTO admin_audit (id, action, booking_code, created_at) VALUES (?1, ?2, ?3, ?4)")
        .bind(crypto.randomUUID(), String(action).slice(0, 80), bookingCode ? String(bookingCode).slice(0, 40) : null, now())
        .run();
    }
  } catch { /* auditoria nunca derruba a requisição */ }
}

/** Compara a senha em tempo constante, sem expor o tamanho real. */
export async function passwordMatches(input, expected) {
  if (!input || !expected) return false;
  const [left, right] = await Promise.all([hmac(String(input), "diniz-login-compare"), hmac(String(expected), "diniz-login-compare")]);
  return timingSafeEqual(left, right);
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

export function normalizeServiceCatalog(raw) {
  const catalog = new Map(SERVICE_CATALOG.map((service) => [service.id, { ...service, active: true }]));
  if (!raw) return [...catalog.values()];
  let entries;
  try { entries = JSON.parse(raw); } catch { return [...catalog.values()]; }
  if (!Array.isArray(entries)) return [...catalog.values()];

  for (const item of entries) {
    if (!item || typeof item !== "object") continue;
    const id = String(item.id || "");
    if (ARCHIVED_SERVICES.has(id) || !CUSTOM_SERVICE_ID.test(id)) continue;
    const base = catalog.get(id);
    const title = base ? base.title : String(item.title || "").trim();
    const priceCents = Math.round(Number(item.priceCents));
    const duration = Math.round(Number(item.duration));
    if (!title || title.length > 80 || priceCents < 0 || priceCents > 1000000 || ![30, 60, 90, 120].includes(duration)) continue;
    catalog.set(id, { id, title, priceCents, duration, active: typeof item.active === "boolean" ? item.active : true });
  }
  return [...catalog.values()];
}

export async function configuredServiceCatalog(env) {
  return normalizeServiceCatalog(await privateSetting(env, "service_catalog"));
}

const INITIAL_COMMERCIAL_PRICE_DEFAULTS = Object.freeze({ viagem: 4900, pos: 5400, banho: 4000, passeios: 4000, fluido: 6000, especiais: 4500 });

/** Retorna preços padrão sem gravar no D1; leituras públicas nunca executam migrações. */
export async function configuredCommercialPricing(env) {
  const stored = await privateSetting(env, "commercial_pricing");
  if (stored) {
    try { return normalizeCommercialPricing(JSON.parse(stored)); } catch { /* retorna os valores padrão em memória */ }
  }
  return normalizeCommercialPricing({ travelFeeCents: DEFAULT_TRAVEL_FEE_CENTS, packagePricesCents: PACKAGE_PRICES_CENTS });
}

/** Aplica os novos valores autorizados em memória até que a administração salve explicitamente. */
export async function effectiveServiceCatalog(env) {
  const catalog = await configuredServiceCatalog(env);
  const storedPricing = await privateSetting(env, "commercial_pricing");
  if (storedPricing) {
    try {
      const parsed = JSON.parse(storedPricing);
      if (parsed && typeof parsed === "object") return catalog;
    } catch { /* configuração ausente/inválida: usa defaults em memória */ }
  }
  return catalog.map((service) => Object.hasOwn(INITIAL_COMMERCIAL_PRICE_DEFAULTS, service.id)
    ? { ...service, priceCents: INITIAL_COMMERCIAL_PRICE_DEFAULTS[service.id] }
    : service);
}

export async function configuredServices(env) {
  return Object.fromEntries((await effectiveServiceCatalog(env))
    .filter((service) => service.active)
    .map(({ id, title, priceCents, duration }) => [id, { title, priceCents, duration }]));
}

/* ------------------------------------------------------------------ *
 * Agendamento (pré-reserva) e horários
 * ------------------------------------------------------------------ */

export function normalizeTimes(input) {
  const list = Array.isArray(input) ? input : input ? [input] : [];
  const valid = [];
  for (const item of list) {
    const time = String(item || "").trim();
    if (!/^\d{2}:\d{2}$/.test(time)) continue;
    const [hours, minutes] = time.split(":").map(Number);
    if (hours > 23 || minutes > 59) continue;
    if (!valid.includes(time)) valid.push(time);
  }
  return valid.sort().slice(0, MAX_TIMES_PER_BOOKING);
}

export function bookingTimes(row) {
  if (!row) return [];
  try {
    const parsed = JSON.parse(row.appointment_times_json || "[]");
    if (Array.isArray(parsed) && parsed.length) return parsed.map(String);
  } catch {
    /* ignora JSON inválido */
  }
  return row.appointment_time ? [row.appointment_time] : [];
}

const MAX_BOOKABLE_DURATION_MINUTES = 120;

/** Duração das reservas já gravadas; IDs desconhecidos usam o máximo aceito, para não prometer capacidade incerta. */
export function bookingDurationMinutes(row, services = {}) {
  let ids;
  try { ids = JSON.parse(row?.services_json || "[]"); } catch { ids = null; }
  if (!Array.isArray(ids) || !ids.length) return MAX_BOOKABLE_DURATION_MINUTES;
  const durations = ids.map((id) => Number(services[String(id)]?.duration));
  if (durations.some((duration) => ![30, 60, 90, 120].includes(duration))) return MAX_BOOKABLE_DURATION_MINUTES;
  return Math.max(...durations);
}

function minutesFromTime(value) {
  if (!/^\d{2}:\d{2}$/.test(String(value || ""))) return null;
  const [hours, minutes] = String(value).split(":").map(Number);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function visitIntervalsOverlap(firstTime, firstDuration, secondTime, secondDuration) {
  const firstStart = minutesFromTime(firstTime);
  const secondStart = minutesFromTime(secondTime);
  if (firstStart === null || secondStart === null) return false;
  return firstStart < secondStart + secondDuration && secondStart < firstStart + firstDuration;
}

/** Retorna inícios conflitantes por sobreposição entre visitas, inclusive dentro do mesmo pedido. */
export function conflictingVisitTimes(times, durationMinutes, busyAppointments = []) {
  const conflicts = new Set();
  const duration = [30, 60, 90, 120].includes(Number(durationMinutes)) ? Number(durationMinutes) : MAX_BOOKABLE_DURATION_MINUTES;
  const candidates = (Array.isArray(times) ? times : []).map(String).sort();
  candidates.forEach((time, index) => {
    if (candidates.slice(0, index).some((previous) => visitIntervalsOverlap(time, duration, previous, duration))) conflicts.add(time);
    if (busyAppointments.some((busy) => visitIntervalsOverlap(time, duration, busy.time, busy.duration))) conflicts.add(time);
  });
  return [...conflicts].sort();
}

/** Um horário bloqueia outro cliente quando já foi pago/confirmado ou enquanto a pré-reserva está válida. */
export function blocksSlot(row, at = Date.now()) {
  if (!row) return false;
  if (["cancelled", "expired", "refused"].includes(row.status)) return false;
  if (row.status === "confirmed" || row.payment_status === "paid") return true;
  if (row.status === "payment_review") return true;
  if (row.status === "awaiting_payment") return row.hold_expires_at ? Date.parse(row.hold_expires_at) > at : true;
  return false;
}

export async function expireStaleHolds(env) {
  if (!env.DB) return;
  await env.DB.prepare("UPDATE bookings SET status = 'expired', updated_at = ?1 WHERE status = 'awaiting_payment' AND hold_expires_at IS NOT NULL AND hold_expires_at <= ?1").bind(now()).run();
}

export async function busyTimesForDate(env, date) {
  const result = await env.DB.prepare("SELECT appointment_time, appointment_times_json, status, payment_status, hold_expires_at FROM bookings WHERE appointment_date = ?1").bind(date).all();
  const busy = new Set();
  const at = Date.now();
  for (const row of result.results || []) {
    if (!blocksSlot(row, at)) continue;
    for (const time of bookingTimes(row)) busy.add(time);
  }
  return busy;
}

export async function busyTimesForDateRange(env, from, to) {
  const result = await env.DB.prepare("SELECT appointment_date, appointment_time, appointment_times_json, status, payment_status, hold_expires_at FROM bookings WHERE appointment_date >= ?1 AND appointment_date <= ?2").bind(from, to).all();
  const busyByDate = new Map();
  const at = Date.now();
  for (const row of result.results || []) {
    if (!blocksSlot(row, at)) continue;
    const date = String(row.appointment_date || "");
    if (!date) continue;
    if (!busyByDate.has(date)) busyByDate.set(date, new Set());
    for (const time of bookingTimes(row)) busyByDate.get(date).add(time);
  }
  return busyByDate;
}

/** Consultas de capacidade: devolve intervalos de reservas ocupadas sem expor dados pessoais. */
export async function busyAppointmentsForDateRange(env, from, to, services = {}) {
  const result = await env.DB.prepare("SELECT appointment_date, appointment_time, appointment_times_json, services_json, status, payment_status, hold_expires_at FROM bookings WHERE appointment_date >= ?1 AND appointment_date <= ?2").bind(from, to).all();
  const busyByDate = new Map();
  const at = Date.now();
  for (const row of result.results || []) {
    if (!blocksSlot(row, at)) continue;
    const date = String(row.appointment_date || "");
    if (!date) continue;
    if (!busyByDate.has(date)) busyByDate.set(date, []);
    const duration = bookingDurationMinutes(row, services);
    for (const time of bookingTimes(row)) busyByDate.get(date).push({ time, duration });
  }
  return busyByDate;
}

/**
 * Confirma a reserva somente depois do pagamento aprovado.
 * Se outro cliente já tiver ocupado o mesmo horário, a reserva fica em análise para estorno manual.
 */
export async function confirmBooking(env, code, { paid = true } = {}) {
  const row = await env.DB.prepare("SELECT * FROM bookings WHERE code = ?1 LIMIT 1").bind(code).first();
  if (!row) return null;
  if (row.status === "confirmed") return row;
  if (row.status === "cancelled") return row;
  const times = bookingTimes(row);
  const services = await configuredServices(env);
  const duration = bookingDurationMinutes(row, services);
  const others = await env.DB.prepare("SELECT code, appointment_time, appointment_times_json, services_json, status, payment_status, hold_expires_at FROM bookings WHERE appointment_date = ?1 AND code <> ?2").bind(row.appointment_date, row.code).all();
  const busy = (others.results || []).filter((other) => blocksSlot(other)).flatMap((other) => bookingTimes(other).map((time) => ({ time, duration: bookingDurationMinutes(other, services) })));
  const conflict = conflictingVisitTimes(times, duration, busy).length > 0;
  const status = conflict ? "payment_review" : "confirmed";
  const updatedAt = now();
  await env.DB.prepare("UPDATE bookings SET status = ?1, payment_status = ?2, paid_at = CASE WHEN ?2 = 'paid' THEN COALESCE(paid_at, ?3) ELSE paid_at END, hold_expires_at = NULL, updated_at = ?3 WHERE code = ?4")
    .bind(status, paid ? "paid" : row.payment_status, updatedAt, row.code)
    .run();
  return { ...row, status, payment_status: paid ? "paid" : row.payment_status, paid_at: row.paid_at || updatedAt };
}

export function publicBooking(row) {
  if (!row) return null;
  const times = bookingTimes(row);
  return {
    code: row.code,
    customerName: row.customer_name,
    phone: row.phone,
    pricing: (() => { try { return row.pricing_json ? JSON.parse(row.pricing_json) : null; } catch { return null; } })(),
    petName: row.pet_name,
    petType: row.pet_type,
    serviceLabel: row.service_label,
    appointmentDate: row.appointment_date,
    appointmentTime: times[0] || row.appointment_time,
    appointmentTimes: times,
    totalCents: row.total_cents,
    paymentCents: row.payment_cents ?? row.total_cents,
    status: row.status,
    paymentStatus: row.payment_status,
    createdAt: row.created_at,
    paidAt: row.paid_at || null,
    cancelledAt: row.cancelled_at,
    completedAt: row.completed_at || null,
    email: row.email || null,
    petProfile: (() => { try { return row.pet_profile_json ? JSON.parse(row.pet_profile_json) : null; } catch { return null; } })(),
    address: row.address_cep || row.address_city || row.address_street ? {
      cep: row.address_cep || "",
      state: row.address_state || "",
      city: row.address_city || "",
      neighborhood: row.address_neighborhood || "",
      street: row.address_street || "",
      number: row.address_number || "",
      complement: row.address_complement || "",
      reference: row.address_reference || "",
    } : null,
  };
}

/** Versão pública sem endereço/telefone, usada quando o cliente prova a posse por código + WhatsApp. */
export function publicBookingSummary(row) {
  if (!row) return null;
  const times = bookingTimes(row);
  return {
    code: row.code,
    customerName: row.customer_name,
    petName: row.pet_name,
    petType: row.pet_type,
    serviceLabel: row.service_label,
    appointmentDate: row.appointment_date,
    appointmentTime: times[0] || row.appointment_time,
    appointmentTimes: times,
    totalCents: row.total_cents,
    paymentCents: row.payment_cents ?? row.total_cents,
    status: row.status,
    paymentStatus: row.payment_status,
    createdAt: row.created_at,
    paidAt: row.paid_at || null,
    cancelledAt: row.cancelled_at,
    completedAt: row.completed_at || null,
    email: row.email || null,
    petProfile: (() => { try { return row.pet_profile_json ? JSON.parse(row.pet_profile_json) : null; } catch { return null; } })(),
    address: null,
    pricing: (() => { try { return row.pricing_json ? JSON.parse(row.pricing_json) : null; } catch { return null; } })(),
  };
}

export function safeBooking(row) {
  return publicBooking(row);
}

export function bookingCode() {
  return `DS-${randomToken(4).toUpperCase()}`;
}

/* ------------------------------------------------------------------ *
 * PIX manual (fallback sem gateway)
 * ------------------------------------------------------------------ */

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
  const normalizedKey = String(key || "").trim();
  const amount = Number(amountCents);
  if (!normalizedKey || !Number.isInteger(amount) || amount <= 0) throw new Error("Chave Pix e valor são obrigatórios.");
  const merchantAccount = tlv("00", "BR.GOV.BCB.PIX") + tlv("01", normalizedKey);
  const additional = tlv("05", ascii(txid, 25) || "***");
  const body = tlv("00", "01") + tlv("01", "12") + tlv("26", merchantAccount) + tlv("52", "0000") + tlv("53", "986") + tlv("54", (amount / 100).toFixed(2)) + tlv("58", "BR") + tlv("59", ascii(receiverName, 25) || "MARIANA") + tlv("60", ascii(city, 15) || "OSASCO") + tlv("62", additional) + "6304";
  return body + crc16(body);
}

export function validatePixPayload(payload) {
  const value = String(payload || "");
  if (value.length < 20) return false;
  const body = value.slice(0, -4);
  const receivedCrc = value.slice(-4);
  return body.endsWith("6304") && /^[0-9A-F]{4}$/.test(receivedCrc) && crc16(body) === receivedCrc;
}

export function validatePixKey(key, keyType) {
  const value = String(key || "").trim();
  const type = String(keyType || "EVP").toUpperCase();
  if (!value || value.length > 100) return false;
  if (type === "CPF") return /^\d{11}$/.test(value.replace(/\D/g, "")) && value.replace(/\D/g, "").length === 11;
  if (type === "CNPJ") return /^\d{14}$/.test(value.replace(/\D/g, "")) && value.replace(/\D/g, "").length === 14;
  if (type === "EMAIL") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  if (type === "TELEFONE") return /^\+?\d{10,15}$/.test(value.replace(/[ ()-]/g, ""));
  return /^[0-9a-fA-F-]{20,50}$/.test(value);
}

/* ------------------------------------------------------------------ *
 * Evolução do banco sem migração manual: colunas do tutor e ficha do pet.
 * O D1 de produção não tem acesso de escrita fora do runtime, então as
 * colunas são criadas de forma idempotente na primeira reserva.
 * ------------------------------------------------------------------ */
const bookingExtrasReady = new WeakMap();

export async function ensureBookingExtras(env) {
  if (!env?.DB) return false;
  const cached = bookingExtrasReady.get(env.DB);
  if (cached) return cached;
  const pending = (async () => {
    const columns = {
      email: "TEXT",
      pet_profile_json: "TEXT",
      completed_at: "TEXT",
      review_invited_at: "TEXT",
      cancellation_reason: "TEXT",
      cancelled_at: "TEXT",
      pricing_json: "TEXT",
    };
    const info = await env.DB.prepare("PRAGMA table_info(bookings)").all();
    const existing = new Set((info.results || []).map((column) => column.name));
    for (const [name, type] of Object.entries(columns)) {
      if (existing.has(name)) continue;
      try { await env.DB.prepare(`ALTER TABLE bookings ADD COLUMN ${name} ${type}`).run(); } catch { /* outra instância já criou */ }
    }
    return true;
  })().catch(() => {
    bookingExtrasReady.delete(env.DB);
    return false;
  });
  bookingExtrasReady.set(env.DB, pending);
  return pending;
}

/** Ficha do pet: apenas campos conhecidos, texto curto e tamanho limitado. */
export const PET_PROFILE_FIELDS = {
  breed: 40, age: 20, weight: 20, sex: 20, size: 20, neutered: 20,
  conditions: 300, medications: 300, allergies: 200, vetName: 80, vetPhone: 30,
  emergencyName: 80, emergencyPhone: 30, feeding: 300, walk: 200, access: 300, notes: 300,
  medSchedules: 200, foodPortion: 120, vetAuthorization: 5, petPhoto: 60000,
};

export function sanitizePetProfile(value) {
  if (!value || typeof value !== "object") return null;
  const profile = {};
  for (const [field, limit] of Object.entries(PET_PROFILE_FIELDS)) {
    const text = String(value[field] ?? "").trim().slice(0, limit);
    if (text) profile[field] = text;
  }
  return Object.keys(profile).length ? profile : null;
}
