const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const SERVICES = {
  viagem: { title: "Visita domiciliar", priceCents: 4900, duration: 60 },
  pos: { title: "Pós-operatório", priceCents: 5400, duration: 60 },
  fluido: { title: "Fluido terapia", priceCents: 2000, duration: 30 },
  banho: { title: "Banho simples", priceCents: 2000, duration: 60 },
  alimentacao: { title: "Alimentação e hidratação", priceCents: 2500, duration: 60 },
  higiene: { title: "Higiene e limpeza", priceCents: 2500, duration: 60 },
  passeios: { title: "Passeios e atividades", priceCents: 3500, duration: 60 },
  especiais: { title: "Cuidados especiais", priceCents: 4500, duration: 60 },
};

export const SERVICE_CATALOG = Object.entries(SERVICES).map(([id, service]) => ({ id, ...service }));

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

/* ------------------------------------------------------------------ *
 * Asaas
 *
 * Regras aplicadas em todas as chamadas autenticadas:
 *  - ambiente de produção => https://api.asaas.com/v3
 *  - header access_token com a chave integral (o "$" inicial é preservado)
 *  - nunca Authorization: Bearer
 *  - Content-Type: application/json apenas quando há corpo JSON
 *  - User-Agent que identifica a aplicação
 *  - a chave nunca aparece em resposta, log ou mensagem de erro
 * ------------------------------------------------------------------ */

export const ASAAS_PRODUCTION_BASE_URL = "https://api.asaas.com/v3";
export const ASAAS_SANDBOX_BASE_URL = "https://api-sandbox.asaas.com/v3";
export const ASAAS_USER_AGENT = "DinizSitter/1.0 (+https://pet-amor.pages.dev)";

function normalizeEnvironment(value) {
  const text = String(value ?? "").trim().toLowerCase();
  if (["production", "prod", "producao", "produção"].includes(text)) return "production";
  if (["sandbox", "hmlg", "homolog", "homologacao", "homologação", "test", "teste"].includes(text)) return "sandbox";
  return "";
}

/** Lê a chave preservando o "$" inicial; remove apenas espaços das bordas, aspas e prefixo Bearer. */
export function asaasAuthKey(env) {
  let key = String(env?.ASAAS_API_KEY ?? "").trim();
  key = key.replace(/^bearer\s+/i, "").trim();
  key = key.replace(/^["'`]+/, "").replace(/["'`]+$/, "").trim();
  return key;
}

/** Impressão digital estável (não reversível) para comparar chaves sem revelá-las. */
function keyFingerprint(key) {
  let left = 0x811c9dc5;
  let right = 0x01000193;
  for (let index = 0; index < key.length; index += 1) {
    const code = key.charCodeAt(index);
    left = Math.imul(left ^ code, 16777619) >>> 0;
    right = Math.imul(right + code + index, 2246822519) >>> 0;
  }
  return `${left.toString(16).padStart(8, "0")}${right.toString(16).padStart(8, "0")}`;
}

export function asaasKeyDiagnostics(env) {
  const raw = typeof env?.ASAAS_API_KEY === "string" ? env.ASAAS_API_KEY : "";
  const key = asaasAuthKey(env);
  const notes = [];
  if (!raw) notes.push({ code: "access_token_not_found", message: "A variável ASAAS_API_KEY não está definida neste ambiente do Cloudflare Pages." });
  else if (!key) notes.push({ code: "access_token_not_found", message: "A variável ASAAS_API_KEY existe, mas está vazia." });
  if (raw && raw !== raw.trim()) notes.push({ code: "whitespace_trimmed", message: "O valor salvo tinha espaço ou quebra de linha nas pontas; o backend removeu apenas essas bordas." });
  if (key) {
    if (!key.startsWith("$")) notes.push({ code: "invalid_access_token_format", message: "A chave não começa com $, então o caractere foi removido ao salvar a variável." });
    if (/\s/.test(key)) notes.push({ code: "invalid_access_token_format", message: "A chave contém espaço ou quebra de linha no meio do valor." });
    if (/^bearer\s+/i.test(raw.trim())) notes.push({ code: "invalid_access_token_format", message: "O valor foi salvo com o prefixo Bearer; o backend removeu esse prefixo automaticamente." });
    if (/^["'`]|["'`]$/.test(raw.trim())) notes.push({ code: "invalid_access_token_format", message: "O valor estava entre aspas; o backend removeu as aspas automaticamente." });
    if (key.length < 40) notes.push({ code: "invalid_access_token_format", message: `A chave tem apenas ${key.length} caracteres, o que indica cópia incompleta.` });
  }
  const prefix = key.startsWith("$aact_prod_") ? "production" : key.startsWith("$aact_hmlg_") ? "sandbox" : key.startsWith("$") ? "unknown" : "none";
  return {
    present: Boolean(raw),
    length: key.length,
    startsWithDollar: key.startsWith("$"),
    hasInternalWhitespace: /\s/.test(key),
    hasBearerPrefix: /^bearer\s+/i.test(raw.trim()),
    wrappedInQuotes: /^["'`]|["'`]$/.test(raw.trim()),
    trimmedOnLoad: Boolean(raw) && raw !== raw.trim(),
    prefix,
    fingerprint: key ? keyFingerprint(key) : null,
    notes,
  };
}

export function asaasConfig(env) {
  const declared = normalizeEnvironment(env?.ASAAS_ENVIRONMENT);
  const environment = declared || "production";
  const key = asaasKeyDiagnostics(env);
  const baseUrl = environment === "production" ? ASAAS_PRODUCTION_BASE_URL : ASAAS_SANDBOX_BASE_URL;
  const environmentMismatch = (key.prefix === "production" && environment !== "production") || (key.prefix === "sandbox" && environment === "production");
  return {
    environment,
    environmentDeclared: Boolean(declared),
    baseUrl,
    userAgent: ASAAS_USER_AGENT,
    configured: key.present && key.length > 0,
    webhookConfigured: Boolean(env?.ASAAS_WEBHOOK_TOKEN),
    environmentMismatch,
    key,
  };
}

const ASAAS_ERROR_GUIDE = {
  access_token_not_found: {
    title: "Credencial ausente",
    message: "O backend não encontrou a chave em ASAAS_API_KEY neste ambiente, então o header access_token foi enviado vazio ou não foi enviado.",
    action: "Cadastre o secret ASAAS_API_KEY em Cloudflare Pages → Settings → Environment variables → Production e gere um novo deploy.",
  },
  invalid_access_token_format: {
    title: "Formato da chave inválido",
    message: "O Asaas reconheceu a requisição, mas o valor recebido não parece uma chave válida. Normalmente isso acontece quando o $ inicial foi removido, a chave foi colada com espaços, aspas ou ficou incompleta.",
    action: "Abra Asaas → Integrações → Chaves de API, copie a chave de Produção inteira (começando com $aact_prod_) e salve novamente em ASAAS_API_KEY sem espaços.",
  },
  invalid_environment: {
    title: "Chave de outro ambiente",
    message: "A chave enviada pertence ao Sandbox, mas o backend está apontando para a API de Produção (ou o contrário).",
    action: "Use uma chave de Produção (prefixo $aact_prod_) com ASAAS_ENVIRONMENT=production, ou uma chave de Sandbox ($aact_hmlg_) com a URL de Sandbox.",
  },
  invalid_access_token: {
    title: "Chave inválida, revogada ou expirada",
    message: "O Asaas recusou a chave: ela não existe mais, foi desativada, expirou por inatividade (3 meses desabilitam e 6 meses expiram) ou foi excluída.",
    action: "Gere uma nova chave de API em Asaas → Integrações → Chaves de API (ambiente Produção) e atualize o secret ASAAS_API_KEY no Cloudflare.",
  },
  invalid_billingtype: {
    title: "Meio de pagamento indisponível",
    message: "O Asaas recusou o meio escolhido. O PIX, por exemplo, só funciona depois que a conta é aprovada no Asaas.",
    action: "Conclua a aprovação da conta no Asaas (Minha conta → Verificação) ou escolha cartão de crédito ou boleto.",
  },
  invalid_value: {
    title: "Valor fora do permitido",
    message: "O Asaas exige valor mínimo de R$ 5,00 para boleto e cartão.",
    action: "Ajuste o valor do serviço no painel Serviços e valores.",
  },
  invalid_object: {
    title: "Dados obrigatórios para este meio de pagamento",
    message: "O Asaas recusou a cobrança por falta de um dado obrigatório (por exemplo, o CPF/CNPJ do cliente para boleto).",
    action: "Use PIX ou cartão de crédito, ou cadastre o CPF do cliente no Asaas antes de emitir boleto.",
  },
  network_error: {
    title: "Falha de rede até o Asaas",
    message: "O backend não conseguiu completar a conexão com api.asaas.com.",
    action: "Tente novamente em alguns instantes. Se persistir, confira se o Asaas está fora do ar.",
  },
};

export function explainAsaasError({ status = 0, code = "", description = "", source = "asaas" } = {}) {
  const normalized = String(code || "").toLowerCase();
  const known = ASAAS_ERROR_GUIDE[normalized];
  if (known) return { code: normalized, status, asaasMessage: description || null, ...known };
  if (status === 401) {
    return {
      code: normalized || "unauthorized",
      status,
      asaasMessage: description || null,
      title: "Não autorizado (401)",
      message: "O Asaas não autenticou a requisição. A causa mais comum é chave inválida para este ambiente.",
      action: "Confira a chave em Asaas → Integrações e o ambiente configurado no Cloudflare.",
    };
  }
  if (status === 403) {
    return {
      code: normalized || "forbidden",
      status,
      asaasMessage: description || null,
      title: "Acesso bloqueado (403)",
      message: "O Asaas recusou a requisição mesmo com autenticação. Isso costuma indicar whitelist de IPs ativa na chave (o Cloudflare sai por IPs variáveis) ou conta restrita.",
      action: "Remova a restrição de IP da chave no Asaas (ou libere os IPs do Cloudflare) e tente novamente.",
    };
  }
  return {
    code: normalized || `http_${status}`,
    status,
    asaasMessage: description || null,
    title: status ? `Erro do Asaas (HTTP ${status})` : "Erro ao chamar o Asaas",
    message: description || "O Asaas retornou uma resposta não esperada.",
    action: "Revise os dados da conta no Asaas e tente novamente.",
  };
}

export class AsaasError extends Error {
  constructor({ status = 0, code = "unknown_error", description = "", source = "asaas" }) {
    super(description || code);
    this.name = "AsaasError";
    this.status = status;
    this.code = code;
    this.description = description;
    this.source = source;
  }

  get diagnosis() {
    return explainAsaasError({ status: this.status, code: this.code, description: this.description, source: this.source });
  }

  toPublic() {
    const diagnosis = this.diagnosis;
    return { status: this.status, code: this.code, message: `${diagnosis.title}: ${diagnosis.message}`, diagnosis };
  }
}

export async function asaasRequest(env, path, options = {}) {
  const config = asaasConfig(env);
  const key = asaasAuthKey(env);
  if (!key) {
    throw new AsaasError({ source: "config", code: "access_token_not_found", description: "A variável ASAAS_API_KEY está vazia neste ambiente." });
  }
  const method = String(options.method || "GET").toUpperCase();
  const headers = {
    accept: "application/json",
    "user-agent": config.userAgent,
    access_token: key,
  };
  let body;
  if (options.body !== undefined && options.body !== null) {
    body = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
    headers["content-type"] = "application/json";
  }
  const url = `${config.baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  let response;
  try {
    response = await fetch(url, { method, headers, body });
  } catch (cause) {
    throw new AsaasError({ source: "network", code: "network_error", description: cause instanceof Error ? cause.message : "Falha de rede" });
  }
  const text = await response.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = {};
    }
  }
  const first = Array.isArray(data?.errors) ? data.errors[0] : null;
  const code = first?.code || (response.ok ? "ok" : `http_${response.status}`);
  // Log seguro: método, rota, status e código do Asaas. A chave nunca é registrada.
  console.log(`[asaas] ${method} ${path} -> HTTP ${response.status} ${code}`);
  if (!response.ok) {
    throw new AsaasError({
      status: response.status,
      code,
      description: first?.description || (typeof data?.message === "string" ? data.message : `Asaas respondeu HTTP ${response.status}`),
    });
  }
  return data;
}

export function mapAsaasPaymentStatus(status) {
  const value = String(status || "").toUpperCase();
  if (["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH", "DUNNING_RECEIVED"].includes(value)) return "approved";
  if (["REFUNDED"].includes(value)) return "refunded";
  if (["REFUND_REQUESTED", "REFUND_IN_PROGRESS"].includes(value)) return "refund_pending";
  if (["OVERDUE", "DELETED"].includes(value)) return "expired";
  if (["CANCELLED", "CANCELED"].includes(value)) return "cancelled";
  if (["REFUSED", "CHARGEBACK_REQUESTED", "CHARGEBACK_DISPUTE", "AWAITING_CHARGEBACK_REVERSAL"].includes(value)) return "refused";
  return "pending";
}

export function paymentStatusFromAsaas(event, payment) {
  const name = String(event || "").toUpperCase();
  if (["PAYMENT_RECEIVED", "PAYMENT_CONFIRMED", "PAYMENT_APPROVED_BY_RISK_ANALYSIS", "PAYMENT_DUNNING_RECEIVED"].includes(name)) return "approved";
  if (["PAYMENT_OVERDUE", "PAYMENT_DELETED"].includes(name)) return "expired";
  if (name === "PAYMENT_REFUNDED") return "refunded";
  if (["PAYMENT_PARTIALLY_REFUNDED", "PAYMENT_REFUND_IN_PROGRESS"].includes(name)) return "refund_pending";
  if (["PAYMENT_CREDIT_CARD_CAPTURE_REFUSED", "PAYMENT_REPROVED_BY_RISK_ANALYSIS", "PAYMENT_CHARGEBACK_REQUESTED"].includes(name)) return "refused";
  if (name === "PAYMENT_CANCELLED") return "cancelled";
  return mapAsaasPaymentStatus(payment?.status);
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
  const others = await env.DB.prepare("SELECT code, appointment_time, appointment_times_json, status, payment_status, hold_expires_at FROM bookings WHERE appointment_date = ?1 AND code <> ?2").bind(row.appointment_date, row.code).all();
  const conflict = (others.results || []).find((other) => blocksSlot(other) && bookingTimes(other).some((time) => times.includes(time)));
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
