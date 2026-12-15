/**
 * Integração com a InfinitePay — Checkout Integrado e InfiniteTap.
 *
 * Endpoints oficiais (https://www.infinitepay.io/checkout-documentacao):
 *  - POST https://api.checkout.infinitepay.io/links          cria o link de pagamento
 *  - POST https://api.checkout.infinitepay.io/payment_check  consulta o status real
 *
 * Regras aplicadas:
 *  - a API Key (inchk_...) só existe no runtime do backend, no header X-Api-Key;
 *  - sem API Key, a conta é identificada pela handle (InfiniteTag sem o "$");
 *  - valores sempre em centavos, recalculados no servidor;
 *  - o webhook não tem assinatura: todo aviso é confirmado via /payment_check;
 *  - a InfinitePay não oferece estorno pela API (só App/Conta Web) nem sandbox.
 */

import { confirmBooking, now } from "./_lib.js";
import { scheduleEmailEvent } from "./_email.js";

export const INFINITEPAY_BASE_URL = "https://api.checkout.infinitepay.io";
export const INFINITEPAY_USER_AGENT = "DinizSitter/1.0 (+https://pet-amor.pages.dev)";
export const INFINITEPAY_PROVIDER = "infinitepay";

export function infinitepayConfig(env) {
  const rawHandle = String(env?.INFINITEPAY_HANDLE ?? "").trim();
  const handle = rawHandle.replace(/^\$/, "").trim();
  const apiKey = String(env?.INFINITEPAY_API_KEY ?? "").trim();
  const baseUrl = String(env?.INFINITEPAY_API_BASE || INFINITEPAY_BASE_URL).replace(/\/+$/, "");
  const siteUrl = String(env?.PUBLIC_SITE_URL || "https://pet-amor.pages.dev").replace(/\/+$/, "");
  return {
    handle,
    handleConfigured: Boolean(handle),
    handleHadDollar: rawHandle.startsWith("$"),
    apiKey,
    apiKeyConfigured: Boolean(apiKey),
    // O objeto options (single_payment, valid_until, payment_methods_enabled) exige API Key.
    optionsEnabled: Boolean(apiKey),
    baseUrl,
    siteUrl,
    configured: Boolean(handle || apiKey),
  };
}

const ERROR_GUIDE = {
  missing_credentials: {
    title: "Integração não configurada",
    message: "O backend não encontrou INFINITEPAY_HANDLE nem INFINITEPAY_API_KEY neste ambiente do Cloudflare Pages.",
    action: "Cadastre INFINITEPAY_HANDLE (sua InfiniteTag, sem o $) nos secrets do projeto no Cloudflare Pages e gere um novo deploy.",
  },
  external_checkout_not_enabled: {
    title: "Checkout Integrado desligado",
    message: "A InfinitePay respondeu que o Checkout Integrado não está habilitado para esta conta (código external_checkout_not_enabled).",
    action: "No App ou na Conta Web da InfinitePay, abra Configurações do Checkout, ative o Checkout Integrado e confira se a handle usada é exatamente a InfiniteTag atual.",
  },
  network_error: {
    title: "Falha de rede até a InfinitePay",
    message: "O backend não conseguiu concluir a conexão com api.checkout.infinitepay.io.",
    action: "Tente novamente em alguns instantes. A InfinitePay não bloqueia IPs estrangeiros, então falhas persistentes costumam ser instabilidade do provedor.",
  },
};

export function explainInfinitePayError({ status = 0, code = "", description = "" } = {}) {
  const normalized = String(code || "").toLowerCase();
  if (ERROR_GUIDE[normalized]) return { code: normalized, status, providerMessage: description || null, ...ERROR_GUIDE[normalized] };
  if (status === 403) {
    return {
      code: normalized || "forbidden",
      status,
      providerMessage: description || null,
      title: "Acesso negado (403)",
      message: "A InfinitePay recusou a requisição. Normalmente a API Key e a handle pertencem a contas diferentes.",
      action: "Use a handle exatamente como aparece na conta dona da API Key ou remova a handle quando a chave já identifica a conta.",
    };
  }
  if (status === 401) {
    return {
      code: normalized || "unauthorized",
      status,
      providerMessage: description || null,
      title: "Não autorizado (401)",
      message: "A API Key foi recusada pela InfinitePay.",
      action: "Gere uma nova chave em Configurações do Checkout → API Keys e atualize o secret INFINITEPAY_API_KEY.",
    };
  }
  return {
    code: normalized || (status ? `http_${status}` : "unknown_error"),
    status,
    providerMessage: description || null,
    title: status ? `Erro da InfinitePay (HTTP ${status})` : "Erro ao chamar a InfinitePay",
    message: description || "A InfinitePay retornou uma resposta não esperada.",
    action: "Confira os dados da conta, o Checkout Integrado habilitado e tente novamente.",
  };
}

export class InfinitePayError extends Error {
  constructor({ status = 0, code = "unknown_error", description = "" } = {}) {
    super(description || code);
    this.name = "InfinitePayError";
    this.status = status;
    this.code = code;
    this.description = description;
  }

  get diagnosis() {
    return explainInfinitePayError({ status: this.status, code: this.code, description: this.description });
  }

  toPublic() {
    const diagnosis = this.diagnosis;
    return { status: this.status, code: this.code, message: `${diagnosis.title}: ${diagnosis.message}`, diagnosis };
  }
}

/** Chamada autenticada (quando há chave) ou identificada pela handle. */
export async function infinitepayRequest(env, path, { method = "POST", body } = {}) {
  const config = infinitepayConfig(env);
  if (!config.apiKey && !config.handle) {
    throw new InfinitePayError({ code: "missing_credentials", description: "Nem INFINITEPAY_HANDLE nem INFINITEPAY_API_KEY estão definidos." });
  }
  const headers = {
    accept: "application/json",
    "content-type": "application/json",
    "user-agent": INFINITEPAY_USER_AGENT,
  };
  if (config.apiKey) headers["X-Api-Key"] = config.apiKey;
  const url = `${config.baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  let response;
  try {
    response = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch (cause) {
    throw new InfinitePayError({ code: "network_error", description: cause instanceof Error ? cause.message : "Falha de rede" });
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
  // Log seguro: rota, status e código. A chave nunca é registrada.
  const code = data?.error?.code || data?.code || (response.ok ? "ok" : `http_${response.status}`);
  console.log(`[infinitepay] ${method} ${path} -> HTTP ${response.status} ${code}`);
  if (!response.ok) {
    throw new InfinitePayError({
      status: response.status,
      code: String(code),
      description: data?.error?.message || data?.message || data?.error || `InfinitePay respondeu HTTP ${response.status}`,
    });
  }
  return data;
}

export function mapInfinitePayEvent(event) {
  const name = String(event || "").toLowerCase();
  if (["paid", "settled"].includes(name)) return "approved";
  if (name === "payment_failed") return "refused";
  if (name === "canceled" || name === "cancelled") return "cancelled";
  if (name === "refunded") return "refunded";
  return "pending";
}

export function mapCaptureMethod(value) {
  const name = String(value || "").toLowerCase();
  if (name === "pix") return "PIX";
  if (name === "credit_card") return "CREDIT_CARD";
  return null;
}

export function phoneForCheckout(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("55")) return `+${digits}`;
  if (digits.length >= 10) return `+55${digits}`;
  return null;
}

export function isoInFuture(seconds) {
  return new Date(Date.now() + seconds * 1000).toISOString();
}

/**
 * Cria o link de pagamento (checkout hospedado).
 * O valor vem sempre de bookings.total_cents — nunca do navegador.
 */
export async function createCheckoutLink(env, { booking, orderNsu, token, origin, method = "CHECKOUT", expiresAt }) {
  const config = infinitepayConfig(env);
  if (!config.configured) throw new InfinitePayError({ code: "missing_credentials", description: "Integração não configurada." });
  const site = String(origin || config.siteUrl).replace(/\/+$/, "");
  const times = (() => {
    try {
      const parsed = JSON.parse(booking.appointment_times_json || "[]");
      if (Array.isArray(parsed) && parsed.length) return parsed.join(", ");
    } catch {
      /* ignora */
    }
    return booking.appointment_time || "";
  })();
  const date = String(booking.appointment_date || "").split("-").reverse().join("/");
  const description = `Diniz Sitter · ${booking.service_label} · ${date} ${times}`.slice(0, 140);
  const amount = Number(booking.total_cents);
  if (!Number.isInteger(amount) || amount < 100) throw new InfinitePayError({ code: "invalid_amount", description: "O valor mínimo aceito pela InfinitePay é R$ 1,00." });

  const redirect = new URL(`${site}/pagamento/retorno`);
  if (token) redirect.searchParams.set("token", token);
  redirect.searchParams.set("order", orderNsu);

  const body = {
    items: [{ quantity: 1, price: amount, description }],
    order_nsu: orderNsu,
    redirect_url: redirect.toString(),
    webhook_url: `${site}/api/payments/webhook`,
  };
  // Com API Key a chave já identifica a conta: enviar a handle junto faz a InfinitePay
  // responder 403 quando a tag e a chave pertencem a cadastros diferentes (ou quando a
  // tag tem diferença de maiúsculas/minúsculas). Sem chave, a handle é a única forma de
  // identificar a conta, então continua sendo enviada.
  if (config.handle && !config.apiKey) body.handle = config.handle;
  const phone = phoneForCheckout(booking.phone);
  if (booking.customer_name || phone) {
    body.customer = { name: String(booking.customer_name || "").slice(0, 120) };
    if (phone) body.customer.phone_number = phone;
  }
  if (booking.address_cep) {
    body.address = {
      cep: String(booking.address_cep).replace(/\D/g, ""),
      street: booking.address_street || "",
      number: booking.address_number || "",
      neighborhood: booking.address_neighborhood || "",
      city: booking.address_city || "",
      state: booking.address_state || "",
      ...(booking.address_complement ? { complement: booking.address_complement } : {}),
    };
  }
  if (config.optionsEnabled) {
    // Exige API Key. single_payment impede pagamento duplicado no mesmo link;
    // valid_until faz o link expirar junto com o hold de 30 minutos.
    body.options = {
      single_payment: true,
      require_delivery_address: false,
      valid_until: expiresAt || isoInFuture(30 * 60),
      ...(method === "PIX" ? { payment_methods_enabled: ["pix"] } : {}),
    };
  }

  const data = await infinitepayRequest(env, "/links", { method: "POST", body });
  const url = typeof data?.url === "string" ? data.url : "";
  if (!/^https:\/\//i.test(url)) throw new InfinitePayError({ code: "invalid_response", description: "A InfinitePay não retornou a URL do checkout." });
  return { url, optionsApplied: config.optionsEnabled };
}

/**
 * Consulta o status real. Exige order_nsu + transaction_nsu + slug
 * (o order_nsu sozinho não basta, segundo a documentação).
 */
export async function checkPayment(env, { orderNsu, transactionNsu, slug }) {
  const config = infinitepayConfig(env);
  if (!orderNsu || !transactionNsu || !slug) return { success: false, paid: false, skipped: true };
  const body = { order_nsu: String(orderNsu), transaction_nsu: String(transactionNsu), slug: String(slug) };
  if (config.handle && !config.apiKey) body.handle = config.handle;
  // Duas tentativas: instabilidade momentânea da InfinitePay não pode virar pagamento perdido.
  let data;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      data = await infinitepayRequest(env, "/payment_check", { method: "POST", body });
      break;
    } catch (cause) {
      if (attempt === 1) throw cause;
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }
  return {
    success: Boolean(data?.success),
    paid: Boolean(data?.paid),
    amount: Number.isFinite(Number(data?.amount)) ? Number(data.amount) : null,
    paidAmount: Number.isFinite(Number(data?.paid_amount)) ? Number(data.paid_amount) : null,
    installments: Number(data?.installments) || 1,
    captureMethod: mapCaptureMethod(data?.capture_method),
    raw: data,
  };
}

/** Deep link do InfiniteTap (celular como maquininha). */
export function buildTapLink({ handle, docNumber, amountCents, method = "credit", installments = 1, orderId, resultUrl }) {
  const params = new URLSearchParams();
  const amount = Math.max(100, Math.round(Number(amountCents) || 0));
  params.set("amount", String(amount));
  params.set("payment_method", method === "debit" ? "debit" : "credit");
  if (method !== "debit") params.set("installments", String(Math.min(12, Math.max(1, Number(installments) || 1))));
  params.set("order_id", String(orderId));
  if (resultUrl) params.set("result_url", String(resultUrl));
  params.set("app_client_referrer", "DinizSitter");
  if (handle) params.set("handle", String(handle).replace(/^\$/, ""));
  if (docNumber) params.set("doc_number", String(docNumber).replace(/\D/g, ""));
  return `infinitepaydash://infinitetap-app?${params.toString()}`;
}

/* ------------------------------------------------------------------ *
 * Migração leve do D1 (sem runner externo): colunas novas do provedor.
 * Cada ALTER é idempotente: se a coluna já existe, o erro é ignorado.
 * ------------------------------------------------------------------ */
const PAYMENT_COLUMNS = [
  ["provider_slug", "TEXT"],
  ["provider_transaction_nsu", "TEXT"],
  ["capture_method", "TEXT"],
  ["confirmation_mode", "TEXT"],
  ["provider_events", "TEXT"],
  ["refund_status", "TEXT"],
  ["refund_receipt_url", "TEXT"],
  ["refund_error", "TEXT"],
  ["refund_requested_at", "TEXT"],
  ["refunded_at", "TEXT"],
];

let schemaReady = null;

export function ensurePaymentSchema(env) {
  if (!env?.DB) return Promise.resolve(false);
  if (!schemaReady) {
    schemaReady = (async () => {
      for (const [name, type] of PAYMENT_COLUMNS) {
        try {
          await env.DB.prepare(`ALTER TABLE payment_transactions ADD COLUMN ${name} ${type}`).run();
        } catch {
          /* coluna já existe */
        }
      }
      return true;
    })().catch(() => {
      schemaReady = null;
      return false;
    });
  }
  return schemaReady;
}

export function appendProviderEvent(existing, entry) {
  let list = [];
  try {
    const parsed = JSON.parse(existing || "[]");
    if (Array.isArray(parsed)) list = parsed;
  } catch {
    list = [];
  }
  list.push(entry);
  return JSON.stringify(list.slice(-20));
}

const PAID_STATUSES = new Set(["approved"]);

/**
 * Aplica o resultado real de uma cobrança no banco, sempre de forma idempotente.
 * É o único caminho que confirma a reserva (webhook, retorno do checkout ou consulta).
 */
export async function applyPaymentOutcome(env, ctx, transactionRow, outcome = {}) {
  const row = await env.DB.prepare("SELECT * FROM payment_transactions WHERE id = ?1 LIMIT 1").bind(transactionRow.id).first();
  if (!row) return null;
  let status = String(outcome.status || "pending");
  const updatedAt = now();
  let note = outcome.note || null;

  // Nunca confie no valor avisado: se a cobrança não bate com o total da reserva, vai para análise.
  if (status === "approved" && Number.isFinite(Number(outcome.amountCents)) && Number(outcome.amountCents) !== Number(row.amount_cents)) {
    status = "review";
    note = `Valor divergente: cobrança de ${Number(outcome.amountCents)} centavos e reserva de ${row.amount_cents} centavos.`;
  }

  const alreadyApproved = PAID_STATUSES.has(row.status);
  const events = appendProviderEvent(row.provider_events, {
    at: updatedAt,
    event: String(outcome.event || outcome.source || "sync"),
    status,
    source: outcome.source || "system",
    transactionNsu: outcome.transactionNsu || null,
    paidAmount: Number.isFinite(Number(outcome.paidAmount)) ? Number(outcome.paidAmount) : null,
  });

  await env.DB.prepare(
    `UPDATE payment_transactions
        SET status = ?1,
            provider_slug = COALESCE(?2, provider_slug),
            provider_transaction_nsu = COALESCE(?3, provider_transaction_nsu),
            capture_method = COALESCE(?4, capture_method),
            installments = ?5,
            confirmation_mode = ?6,
            provider_events = ?7,
            last_event_id = COALESCE(?8, last_event_id),
            updated_at = ?9
      WHERE id = ?10`,
  )
    .bind(
      status,
      outcome.slug || null,
      outcome.transactionNsu || null,
      outcome.captureMethod || null,
      Math.min(12, Math.max(1, Number(outcome.installments) || Number(row.installments) || 1)),
      status === "approved" ? outcome.confirmationMode || "auto" : row.confirmation_mode,
      events,
      outcome.eventId || null,
      updatedAt,
      row.id,
    )
    .run();

  if (status === "approved" && !alreadyApproved) {
    await confirmBooking(env, row.booking_code, { paid: true });
    await scheduleEmailEvent(ctx, env, row.booking_code, "booking_confirmed");
    await scheduleEmailEvent(ctx, env, row.booking_code, "payment_confirmed");
  } else if (status === "refused") {
    await env.DB.prepare("UPDATE bookings SET payment_status = 'refused', updated_at = ?1 WHERE code = ?2 AND status = 'awaiting_payment'").bind(updatedAt, row.booking_code).run();
    await scheduleEmailEvent(ctx, env, row.booking_code, "payment_failed");
  } else if (status === "cancelled" || status === "expired") {
    await env.DB.prepare("UPDATE bookings SET status = 'expired', payment_status = 'cancelled', updated_at = ?1 WHERE code = ?2 AND status = 'awaiting_payment'").bind(updatedAt, row.booking_code).run();
  } else if (status === "refunded") {
    await env.DB.prepare("UPDATE bookings SET status = 'cancelled', payment_status = 'refunded', updated_at = ?1 WHERE code = ?2").bind(updatedAt, row.booking_code).run();
    await scheduleEmailEvent(ctx, env, row.booking_code, "payment_refunded");
  }

  return { row: { ...row, status, provider_slug: outcome.slug || row.provider_slug }, status, note };
}
