import { confirmBooking, error, isAdmin, json, now, publicBooking, readJson } from "../_lib.js";
import { scheduleEmailEvent } from "../_email.js";
import { buildTapLink, ensurePaymentSchema, explainInfinitePayError, infinitepayConfig } from "../_infinitepay.js";
import { completeRefund, requestRefund } from "../_refund.js";
import { queueRefundReminders } from "../_email.js";

const MANUAL_METHODS = {
  infinite_tap: "InfiniteTap (presencial)",
  cash: "Dinheiro (presencial)",
  pix_manual: "Pix manual (conferido no extrato)",
  transfer: "Transferência bancária",
  card_manual: "Cartão na maquininha",
};

function checksFor(config) {
  const checks = [];
  checks.push({
    id: "credentials",
    label: "Handle ou API Key da InfinitePay carregada no backend",
    ok: config.configured,
    detail: config.configured
      ? `${config.handleConfigured ? "INFINITEPAY_HANDLE definida" : "handle ausente"} · ${config.apiKeyConfigured ? "INFINITEPAY_API_KEY definida" : "API Key ausente"}.`
      : "Defina INFINITEPAY_HANDLE (InfiniteTag sem o $) ou INFINITEPAY_API_KEY nos secrets do Cloudflare Pages.",
  });
  checks.push({
    id: "handle_format",
    label: "Handle sem o símbolo $ e sem espaços",
    ok: !config.handleConfigured || (!config.handle.startsWith("$") && !/\s/.test(config.handle)),
    detail: config.handleConfigured
      ? (config.handleHadDollar ? "A handle foi salva com o $; o backend removeu o símbolo automaticamente." : `Handle usada: ${config.handle}.`)
      : "Sem handle: a conta será identificada pela API Key.",
  });
  checks.push({
    id: "api_key_format",
    label: "API Key no formato inchk_ (opcional, mas necessária para options)",
    ok: !config.apiKeyConfigured || (config.apiKey.startsWith("inchk_") && config.apiKey.length >= 20),
    detail: config.apiKeyConfigured
      ? (config.apiKey.startsWith("inchk_") ? `Chave inchk_ com ${config.apiKey.length} caracteres.` : "A chave não começa com inchk_; confira se copiou a chave do Checkout Integrado.")
      : "Sem API Key: o link não pode usar single_payment nem valid_until.",
  });
  checks.push({
    id: "options",
    label: "Link com pagamento único e expiração junto ao hold de 30 minutos",
    ok: config.optionsEnabled,
    detail: config.optionsEnabled
      ? "options.single_payment e options.valid_until serão enviados em cada link."
      : "Sem API Key o link aceita mais de um pagamento e nunca expira. Recomenda-se criar a chave em Configurações do Checkout.",
  });
  checks.push({
    id: "base_url",
    label: "URL base oficial (https://api.checkout.infinitepay.io)",
    ok: config.baseUrl === "https://api.checkout.infinitepay.io",
    detail: `URL usada: ${config.baseUrl}.`,
  });
  checks.push({
    id: "webhook",
    label: "Webhook público configurado",
    ok: Boolean(config.siteUrl),
    detail: `Webhook enviado nos links: ${config.siteUrl}/api/payments/webhook. Sem assinatura: todo aviso é confirmado em /payment_check.`,
  });
  checks.push({
    id: "backend_only",
    label: "Credencial usada apenas no backend",
    ok: true,
    detail: "Nenhuma chamada autenticada é feita pelo navegador; a chave nunca entra no bundle.",
  });
  return checks;
}

function diagnostics(env) {
  const config = infinitepayConfig(env);
  const checks = checksFor(config);
  return json({
    ok: checks.every((check) => check.ok),
    status: config.configured ? "configured" : "missing_credentials",
    provider: "infinitepay",
    environment: "production",
    baseUrl: config.baseUrl,
    siteUrl: config.siteUrl,
    handle: config.handle || null,
    apiKeyConfigured: config.apiKeyConfigured,
    optionsEnabled: config.optionsEnabled,
    testedAt: now(),
    diagnosis: config.configured ? null : explainInfinitePayError({ code: "missing_credentials" }),
    checks,
    note: "A InfinitePay não oferece ambiente de testes. A validação real é uma compra de baixo valor (mínimo R$ 1,00), que pode ser estornada depois no App.",
  });
}

function parseEvents(value) {
  try {
    const list = JSON.parse(value || "[]");
    return Array.isArray(list) ? list.slice(-10) : [];
  } catch {
    return [];
  }
}

async function listTransactions(env, { status, method }) {
  const filters = [];
  const values = [];
  if (status) {
    filters.push(`p.status = ?${values.length + 1}`);
    values.push(status);
  }
  if (method) {
    filters.push(`p.method = ?${values.length + 1}`);
    values.push(method);
  }
  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const result = await env.DB.prepare(
    `SELECT p.*, b.customer_name, b.service_label, b.appointment_date, b.appointment_time, b.status AS booking_status
       FROM payment_transactions p LEFT JOIN bookings b ON b.code = p.booking_code
       ${where} ORDER BY p.created_at DESC LIMIT 300`,
  )
    .bind(...values)
    .all();
  return (result.results || []).map((row) => ({
    id: row.id,
    bookingCode: row.booking_code,
    customerName: row.customer_name,
    serviceLabel: row.service_label,
    appointmentDate: row.appointment_date,
    appointmentTime: row.appointment_time,
    bookingStatus: row.booking_status,
    provider: row.provider,
    method: row.method,
    installments: row.installments,
    amountCents: row.amount_cents,
    status: row.status,
    checkoutUrl: row.invoice_url,
    orderNsu: row.external_reference,
    transactionNsu: row.provider_transaction_nsu || row.provider_payment_id || null,
    slug: row.provider_slug || null,
    captureMethod: row.capture_method || null,
    confirmationMode: row.confirmation_mode || null,
    refundStatus: row.refund_status || null,
    refundReceiptUrl: row.refund_receipt_url || null,
    refundRequestedAt: row.refund_requested_at || null,
    refundedAt: row.refunded_at || null,
    events: parseEvents(row.provider_events),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function onRequestGet({ request, env, ctx }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  const url = new URL(request.url);
  if (url.searchParams.get("test") === "1") return diagnostics(env);
  if (!env.DB) return error("Banco não configurado.", 503);
  await ensurePaymentSchema(env);
  await queueRefundReminders(env, ctx);
  const transactions = await listTransactions(env, { status: url.searchParams.get("status") || "", method: url.searchParams.get("method") || "" });
  const config = infinitepayConfig(env);

  const stats = await env.DB.prepare(`SELECT
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
      SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
      SUM(CASE WHEN status IN ('refused','error') THEN 1 ELSE 0 END) AS failed,
      SUM(CASE WHEN status = 'review' THEN 1 ELSE 0 END) AS review,
      SUM(CASE WHEN refund_status = 'refund_pending' THEN 1 ELSE 0 END) AS refunds,
      COALESCE(SUM(CASE WHEN status = 'approved' THEN amount_cents ELSE 0 END), 0) AS approved_cents
    FROM payment_transactions`).first();
  return json({
    stats: {
      pending: Number(stats?.pending || 0),
      approved: Number(stats?.approved || 0),
      failed: Number(stats?.failed || 0),
      review: Number(stats?.review || 0),
      refunds: Number(stats?.refunds || 0),
      approvedCents: Number(stats?.approved_cents || 0),
    },
    transactions,
    gateway: {
      provider: "infinitepay",
      configured: config.configured,
      handleConfigured: config.handleConfigured,
      apiKeyConfigured: config.apiKeyConfigured,
      optionsEnabled: config.optionsEnabled,
      baseUrl: config.baseUrl,
      siteUrl: config.siteUrl,
      webhookUrl: `${config.siteUrl}/api/payments/webhook`,
      environment: "production",
    },
  });
}

export async function onRequestPost({ request, env, ctx }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  if (!env.DB) return error("Banco não configurado.", 503);
  await ensurePaymentSchema(env);
  const body = await readJson(request);
  const action = String(body?.action || "diagnostics");
  const code = String(body?.code || "").trim().toUpperCase();

  if (action === "diagnostics") return diagnostics(env);

  if (action === "tap_link") {
    const booking = await env.DB.prepare("SELECT * FROM bookings WHERE code = ?1 LIMIT 1").bind(code).first();
    if (!booking) return error("Agendamento não encontrado.", 404);
    if (booking.status === "cancelled") return error("Não é possível cobrar um agendamento cancelado.", 409);
    const config = infinitepayConfig(env);
    const tapMethod = String(body?.method || "credit") === "debit" ? "debit" : "credit";
    const installments = Math.min(12, Math.max(1, Number(body?.installments) || 1));
    const orderId = `${booking.code}-TAP-${Date.now().toString(36).toUpperCase()}`;
    const resultUrl = `${config.siteUrl}/api/payments/tap-return?order=${encodeURIComponent(orderId)}`;
    const deeplink = buildTapLink({
      handle: config.handle,
      docNumber: String(env.INFINITEPAY_DOC_NUMBER || ""),
      amountCents: booking.total_cents,
      method: tapMethod,
      installments,
      orderId,
      resultUrl,
    });
    const createdAt = now();
    await env.DB.prepare(
      `INSERT INTO payment_transactions (id, booking_code, provider, method, installments, amount_cents, status, confirmation_mode, external_reference, provider_events, created_at, updated_at)
       VALUES (?1, ?2, 'infinitetap', 'INFINITE_TAP', ?3, ?4, 'pending', 'admin', ?5, ?6, ?7, ?7)`,
    )
      .bind(crypto.randomUUID(), booking.code, tapMethod === "debit" ? 1 : installments, booking.total_cents, orderId, JSON.stringify([{ at: createdAt, event: "tap_link_created", status: "pending", source: "admin" }]), createdAt)
      .run();
    return json({
      deeplink,
      orderId,
      message: "Abra o link no celular com o app InfinitePay instalado. A venda só é registrada como paga depois que a Mariana confirmar o comprovante/NSU no painel.",
    });
  }

  if (action === "manual_payment") {
    const booking = await env.DB.prepare("SELECT * FROM bookings WHERE code = ?1 LIMIT 1").bind(code).first();
    if (!booking) return error("Agendamento não encontrado.", 404);
    if (booking.status === "cancelled") return error("Não é possível registrar pagamento de um agendamento cancelado.", 409);
    if (booking.payment_status === "paid") return error("Este agendamento já está pago.", 409);
    const method = String(body?.method || "");
    if (!MANUAL_METHODS[method]) return error("Informe uma forma de pagamento presencial válida.");
    const amountCents = Math.round(Number(body?.amountCents ?? booking.total_cents));
    if (!Number.isInteger(amountCents) || amountCents < 100 || amountCents > 1000000) return error("Informe um valor entre R$ 1,00 e R$ 10.000,00.");
    const transactionId = String(body?.transactionId || "").trim().slice(0, 120) || null;
    const note = String(body?.note || "").trim().slice(0, 300) || null;
    const createdAt = now();
    const id = crypto.randomUUID();
    await env.DB.prepare(
      `INSERT INTO payment_transactions (id, booking_code, provider, method, installments, amount_cents, status, confirmation_mode, provider_transaction_nsu, external_reference, provider_events, created_at, updated_at)
       VALUES (?1, ?2, 'manual', ?3, 1, ?4, 'approved', 'admin', ?5, ?6, ?7, ?8, ?8)`,
    )
      .bind(
        id,
        code,
        MANUAL_METHODS[method],
        amountCents,
        transactionId,
        `manual-${code}-${Date.now().toString(36).toUpperCase()}`,
        JSON.stringify([{ at: createdAt, event: "manual_payment", status: "approved", source: "admin", note }]),
        createdAt,
      )
      .run();
    const confirmed = await confirmBooking(env, code, { paid: true });
    await scheduleEmailEvent(ctx, env, code, "booking_confirmed");
    await scheduleEmailEvent(ctx, env, code, "payment_confirmed");
    await env.DB.prepare("INSERT INTO admin_audit (id, action, booking_code, created_at) VALUES (?1, 'manual_payment_confirmed', ?2, ?3)").bind(crypto.randomUUID(), code, createdAt).run();
    return json({ booking: publicBooking(confirmed), message: "Pagamento presencial registrado como confirmação administrativa (separada da confirmação automática da operadora)." });
  }

  if (action === "refund_request") {
    const result = await requestRefund(env, ctx, code, String(body?.reason || "Cancelamento solicitado pela administração"), "admin");
    if (result.status === "not_found") return error(result.message, 404);
    return json(result);
  }

  if (action === "refund_complete") {
    const result = await completeRefund(env, ctx, code, { note: body?.note, receiptUrl: body?.receiptUrl });
    if (result.status === "not_found") return error(result.message, 404);
    return json(result);
  }

  return error("Ação inválida.");
}
