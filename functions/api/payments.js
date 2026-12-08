import { asaasRequest, error, json, normalizePhone, now, paymentConfig, readJson } from "./_lib.js";

const methods = new Set(["PIX", "BOLETO", "CREDIT_CARD"]);
const safeTransaction = (row) => row && ({ id: row.id, bookingCode: row.booking_code, method: row.method, installments: row.installments, amountCents: row.amount_cents, status: row.status, invoiceUrl: row.invoice_url, pixPayload: row.pix_payload, pixExpiration: row.pix_expiration, bankSlipUrl: row.bank_slip_url, bankSlipLine: row.bank_slip_line, providerPaymentId: row.provider_payment_id, createdAt: row.created_at, updatedAt: row.updated_at });
const dueDate = () => new Date(Date.now() + 86400000).toISOString().slice(0, 10);

async function pixDetails(env, paymentId) {
  return asaasRequest(env, `/payments/${encodeURIComponent(paymentId)}/pixQrCode`, { method: "GET" });
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) return error("Banco não configurado.", 503);
  const url = new URL(request.url);
  const code = String(url.searchParams.get("code") || "").trim().toUpperCase();
  const phone = normalizePhone(url.searchParams.get("phone"));
  if (!code || phone.length < 10) return error("Informe o código e o WhatsApp do agendamento.");
  const booking = await env.DB.prepare("SELECT code FROM bookings WHERE code = ?1 AND phone = ?2 LIMIT 1").bind(code, phone).first();
  if (!booking) return error("Agendamento não encontrado.", 404);
  const result = await env.DB.prepare("SELECT * FROM payment_transactions WHERE booking_code = ?1 ORDER BY created_at DESC").bind(code).all();
  return json({ configured: paymentConfig(env).configured, transactions: (result.results || []).map(safeTransaction) });
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return error("Banco não configurado.", 503);
  if (!paymentConfig(env).configured) return error("O gateway de pagamentos ainda não foi configurado no Cloudflare.", 503);
  const body = await readJson(request);
  const code = String(body?.code || "").trim().toUpperCase();
  const phone = normalizePhone(body?.phone);
  const method = String(body?.method || "").toUpperCase();
  const installments = Math.min(4, Math.max(1, Number(body?.installments) || 1));
  if (!code || phone.length < 10 || !methods.has(method)) return error("Informe o agendamento e uma forma de pagamento válida.");
  if (method !== "CREDIT_CARD" && installments !== 1) return error("Parcelamento está disponível somente para cartão de crédito.");
  const booking = await env.DB.prepare("SELECT * FROM bookings WHERE code = ?1 AND phone = ?2 LIMIT 1").bind(code, phone).first();
  if (!booking) return error("Agendamento não encontrado.", 404);
  if (booking.status === "cancelled") return error("Este agendamento está cancelado.");
  const existing = await env.DB.prepare("SELECT * FROM payment_transactions WHERE booking_code = ?1 AND method = ?2 AND status IN ('pending','approved') ORDER BY created_at DESC LIMIT 1").bind(code, method).first();
  if (existing) return json({ transaction: safeTransaction(existing) });

  try {
    const customer = await asaasRequest(env, "/customers", { method: "POST", body: JSON.stringify({ name: booking.customer_name, mobilePhone: phone, externalReference: `diniz-${code}` }) });
    const externalReference = `${code}-${method}-${Date.now()}`;
    const paymentBody = { customer: customer.id, billingType: method, value: (booking.deposit_cents / 100).toFixed(2), dueDate: dueDate(), description: `Sinal Diniz Sitter · ${booking.service_label}`, externalReference };
    if (method === "CREDIT_CARD" && installments > 1) { delete paymentBody.value; paymentBody.installmentCount = installments; paymentBody.totalValue = (booking.deposit_cents / 100).toFixed(2); }
    const payment = await asaasRequest(env, "/payments", { method: "POST", body: JSON.stringify(paymentBody) });
    let pix = null;
    if (method === "PIX") pix = await pixDetails(env, payment.id);
    const createdAt = now();
    const id = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO payment_transactions (id, booking_code, provider, provider_payment_id, provider_customer_id, method, installments, amount_cents, status, invoice_url, pix_payload, pix_expiration, bank_slip_url, bank_slip_line, external_reference, created_at, updated_at) VALUES (?1, ?2, 'asaas', ?3, ?4, ?5, ?6, ?7, 'pending', ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?14)").bind(id, code, payment.id, customer.id, method, installments, booking.deposit_cents, payment.invoiceUrl || null, pix?.payload || null, pix?.expirationDate || null, payment.bankSlipUrl || null, payment.identificationField || payment.nossoNumero || null, externalReference, createdAt).run();
    const row = await env.DB.prepare("SELECT * FROM payment_transactions WHERE id = ?1").bind(id).first();
    return json({ transaction: safeTransaction(row) }, 201);
  } catch (cause) {
    return error(cause instanceof Error ? cause.message : "Não foi possível criar a cobrança.", 502);
  }
}
