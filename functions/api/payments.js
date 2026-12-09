import {
  AsaasError,
  asaasConfig,
  asaasRequest,
  bookingTimes,
  confirmBooking,
  error,
  expireStaleHolds,
  json,
  mapAsaasPaymentStatus,
  now,
  normalizePhone,
  publicBooking,
  privateSetting,
  pixPayload,
  validatePixPayload,
  readJson,
  sha256Hex,
} from "./_lib.js";
import { scheduleEmailEvent } from "./_email.js";

const methods = new Set(["PIX", "BOLETO", "CREDIT_CARD"]);

const safeTransaction = (row) =>
  row && {
    id: row.id,
    bookingCode: row.booking_code,
    method: row.method,
    installments: row.installments,
    amountCents: row.amount_cents,
    status: row.status,
    invoiceUrl: row.invoice_url,
    pixPayload: row.pix_payload,
    pixImage: row.pix_image || null,
    pixExpiration: row.pix_expiration,
    bankSlipUrl: row.bank_slip_url,
    bankSlipLine: row.bank_slip_line,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

function todayInSaoPaulo(offsetDays = 0) {
  return new Date(Date.now() + offsetDays * 86400000 - 3 * 3600000).toISOString().slice(0, 10);
}

function formatDate(date) {
  return String(date || "").split("-").reverse().join("/");
}

async function expireDirectPix(env, bookingCode) {
  await env.DB.prepare("UPDATE payment_transactions SET status = 'expired', updated_at = ?1 WHERE booking_code = ?2 AND provider = 'banco_inter_pix' AND status = 'pending' AND pix_expiration IS NOT NULL AND pix_expiration <= ?1").bind(now(), bookingCode).run();
}

async function loadBookingByToken(env, token) {
  if (!token) return null;
  return env.DB.prepare("SELECT * FROM bookings WHERE hold_token_hash = ?1 LIMIT 1").bind(await sha256Hex(token)).first();
}

async function updateTransactionStatus(env, row, status) {
  const updatedAt = now();
  await env.DB.prepare("UPDATE payment_transactions SET status = ?1, updated_at = ?2 WHERE id = ?3").bind(status, updatedAt, row.id).run();
  if (status === "approved") { await confirmBooking(env, row.booking_code, { paid: true }); await scheduleEmailEvent(null, env, row.booking_code, "booking_confirmed"); await scheduleEmailEvent(null, env, row.booking_code, "payment_confirmed"); }
  if (["failed", "refused", "expired"].includes(status)) await scheduleEmailEvent(null, env, row.booking_code, "payment_failed");
  return status;
}

/** Consulta o Asaas para não depender exclusivamente do webhook. */
async function reconcileBooking(env, booking, { force = false } = {}) {
  const result = await env.DB.prepare("SELECT * FROM payment_transactions WHERE booking_code = ?1 AND status = 'pending'").bind(booking.code).all();
  for (const row of result.results || []) {
    if (!row.provider_payment_id) continue;
    const lastCheck = Date.parse(row.updated_at || row.created_at || 0);
    if (!force && Number.isFinite(lastCheck) && Date.now() - lastCheck < 8000) continue;
    try {
      const payment = await asaasRequest(env, `/payments/${encodeURIComponent(row.provider_payment_id)}`, { method: "GET" });
      const status = mapAsaasPaymentStatus(payment?.status);
      if (status !== row.status) await updateTransactionStatus(env, row, status);
    } catch (cause) {
      console.log(`[asaas] reconciliação ignorada para ${row.id}: ${cause instanceof Error ? cause.message : "erro"}`);
    }
  }
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) return error("Banco não configurado.", 503);
  const url = new URL(request.url);
  const token = String(url.searchParams.get("token") || "").trim();
  const code = String(url.searchParams.get("code") || "").trim().toUpperCase();
  const phone = normalizePhone(url.searchParams.get("phone"));
  const force = url.searchParams.get("refresh") === "1";

  await expireStaleHolds(env);

  const booking = token
    ? await loadBookingByToken(env, token)
    : code && phone.length >= 10
      ? await env.DB.prepare("SELECT * FROM bookings WHERE code = ?1 AND phone = ?2 LIMIT 1").bind(code, phone).first()
      : null;
  if (!booking) return error("Pedido de reserva não encontrado.", 404);

  await expireDirectPix(env, booking.code);

  if (booking.status === "awaiting_payment" && asaasConfig(env).configured) await reconcileBooking(env, booking, { force });

  const fresh = await env.DB.prepare("SELECT * FROM bookings WHERE code = ?1 LIMIT 1").bind(booking.code).first();
  const result = await env.DB.prepare("SELECT * FROM payment_transactions WHERE booking_code = ?1 ORDER BY created_at DESC").bind(booking.code).all();
  const confirmed = fresh.status === "confirmed" || fresh.status === "payment_review";
  return json({
    status: fresh.status,
    paymentStatus: fresh.payment_status,
    expiresAt: fresh.hold_expires_at || null,
    paid: fresh.payment_status === "paid",
    confirmed,
    booking: confirmed ? publicBooking(fresh) : null,
    configured: asaasConfig(env).configured,
    environment: asaasConfig(env).environment,
    transactions: (result.results || []).map(safeTransaction),
  });
}

export async function onRequestPost({ request, env, ctx }) {
  if (!env.DB) return error("Banco não configurado.", 503);
  const body = await readJson(request);
  const token = String(body?.token || "").trim();
  const method = String(body?.method || "PIX").toUpperCase();
  const installments = Math.min(4, Math.max(1, Number(body?.installments) || 1));
  if (!token || !methods.has(method)) return error("Informe o pedido de reserva e uma forma de pagamento válida.");
  if (method !== "CREDIT_CARD" && installments !== 1) return error("Parcelamento está disponível somente para cartão de crédito.");

  const booking = await loadBookingByToken(env, token);
  if (!booking) return error("Pedido de reserva não encontrado. Faça o agendamento novamente.", 404);
  if (booking.status === "confirmed" || booking.status === "payment_review") return json({ paid: true, booking: publicBooking(booking) });
  if (booking.status !== "awaiting_payment") return error("O prazo deste pedido expirou. Faça um novo agendamento.", 410);
  if (booking.hold_expires_at && Date.parse(booking.hold_expires_at) <= Date.now()) return error("O prazo de pagamento expirou. Faça um novo agendamento.", 410);

  await scheduleEmailEvent(ctx, env, booking.code, "payment_pending");

  const amountCents = Number(booking.total_cents);
  if (method === "PIX") {
    const rawPix = await privateSetting(env, "pix_config");
    let pixConfig = null;
    try { pixConfig = rawPix ? JSON.parse(rawPix) : null; } catch { pixConfig = null; }
    if (!pixConfig?.key || !pixConfig.confirmedAt) return error("O Pix direto ainda não foi configurado e confirmado pela administradora.", 503);
    const existingPix = await env.DB.prepare("SELECT * FROM payment_transactions WHERE booking_code = ?1 AND provider = 'banco_inter_pix' AND method = 'PIX' AND status = 'pending' ORDER BY created_at DESC LIMIT 1").bind(booking.code).first();
    if (existingPix) return json({ transaction: safeTransaction(existingPix), paid: false, provider: "banco_inter_pix" });
    const payload = pixPayload({ key: pixConfig.key, amountCents, txid: booking.code.replace(/[^A-Z0-9]/g, "").slice(0, 25), receiverName: pixConfig.receiverName, city: pixConfig.city });
    if (!validatePixPayload(payload)) return error("Não foi possível validar o QR Code Pix gerado.", 502);
    const createdAt = now();
    const id = crypto.randomUUID();
    const externalReference = `PIX-${booking.code}-${Date.now()}`;
    await env.DB.prepare(
      `INSERT INTO payment_transactions (id, booking_code, provider, provider_payment_id, provider_customer_id, method, installments, amount_cents, status, invoice_url, pix_payload, pix_image, pix_expiration, bank_slip_url, bank_slip_line, external_reference, created_at, updated_at)
       VALUES (?1, ?2, 'banco_inter_pix', NULL, NULL, 'PIX', 1, ?3, 'pending', NULL, ?4, NULL, ?5, NULL, NULL, ?6, ?7, ?7)`,
    ).bind(id, booking.code, amountCents, payload, booking.hold_expires_at || null, externalReference, createdAt).run();
    const row = await env.DB.prepare("SELECT * FROM payment_transactions WHERE id = ?1").bind(id).first();
    return json({ transaction: safeTransaction(row), paid: false, provider: "banco_inter_pix" }, 201);
  }

  const config = asaasConfig(env);
  if (!config.configured) {
    const diagnosis = new AsaasError({ source: "config", code: "access_token_not_found", description: "ASAAS_API_KEY não configurada" }).toPublic();
    return json({ error: diagnosis.message, code: diagnosis.code, diagnosis: diagnosis.diagnosis, whatsapp: "https://wa.me/5511933753207" }, 503);
  }

  const existing = await env.DB.prepare("SELECT * FROM payment_transactions WHERE booking_code = ?1 AND method = ?2 AND status = 'pending' AND installments = ?3 ORDER BY created_at DESC LIMIT 1")
    .bind(booking.code, method, installments)
    .first();
  if (existing) {
    if (method === "PIX" && !existing.pix_payload) {
      try {
        const pix = await asaasRequest(env, `/payments/${encodeURIComponent(existing.provider_payment_id)}/pixQrCode`, { method: "GET" });
        await env.DB.prepare("UPDATE payment_transactions SET pix_payload = ?1, pix_image = ?2, pix_expiration = ?3, updated_at = ?4 WHERE id = ?5")
          .bind(pix?.payload || null, pix?.encodedImage || null, pix?.expirationDate || null, now(), existing.id)
          .run();
        const refreshed = await env.DB.prepare("SELECT * FROM payment_transactions WHERE id = ?1").bind(existing.id).first();
        return json({ transaction: safeTransaction(refreshed), paid: false });
      } catch {
        /* segue para criar uma nova cobrança */
      }
    } else {
      return json({ transaction: safeTransaction(existing), paid: false });
    }
  }

  const times = bookingTimes(booking);
  const value = (amountCents / 100).toFixed(2);

  try {
    let customerId = null;
    const previous = await env.DB.prepare("SELECT provider_customer_id FROM payment_transactions WHERE booking_code = ?1 AND provider_customer_id IS NOT NULL ORDER BY created_at DESC LIMIT 1").bind(booking.code).first();
    if (previous?.provider_customer_id) {
      customerId = previous.provider_customer_id;
    } else {
      let customer;
      try {
        customer = await asaasRequest(env, "/customers", {
          method: "POST",
          body: { name: booking.customer_name, mobilePhone: booking.phone, externalReference: `diniz-${booking.code}` },
        });
      } catch (cause) {
        // O Asaas valida o celular e pode recusar números de teste; nesse caso o cadastro segue sem telefone.
        if (!(cause instanceof AsaasError) || !["invalid_mobilePhone", "invalid_phone"].includes(cause.code)) throw cause;
        customer = await asaasRequest(env, "/customers", {
          method: "POST",
          body: { name: booking.customer_name, externalReference: `diniz-${booking.code}` },
        });
      }
      customerId = customer.id;
    }

    const externalReference = `${booking.code}-${method}-${Date.now()}`;
    const description = `Diniz Sitter · ${booking.service_label} · ${formatDate(booking.appointment_date)} ${times.join(", ")}`;
    const paymentBody = {
      customer: customerId,
      billingType: method,
      dueDate: method === "PIX" ? todayInSaoPaulo() : todayInSaoPaulo(1),
      description: description.slice(0, 500),
      externalReference,
    };
    if (method === "CREDIT_CARD" && installments > 1) {
      paymentBody.installmentCount = installments;
      paymentBody.totalValue = Number(value);
    } else {
      paymentBody.value = Number(value);
    }

    const payment = await asaasRequest(env, "/payments", { method: "POST", body: paymentBody });

    let pix = null;
    if (method === "PIX") {
      try {
        pix = await asaasRequest(env, `/payments/${encodeURIComponent(payment.id)}/pixQrCode`, { method: "GET" });
      } catch (cause) {
        console.log(`[asaas] QR Code PIX indisponível para ${payment.id}: ${cause instanceof Error ? cause.message : "erro"}`);
      }
    }

    const createdAt = now();
    const id = crypto.randomUUID();
    await env.DB.prepare(
      `INSERT INTO payment_transactions (id, booking_code, provider, provider_payment_id, provider_customer_id, method, installments, amount_cents, status, invoice_url, pix_payload, pix_image, pix_expiration, bank_slip_url, bank_slip_line, external_reference, created_at, updated_at)
       VALUES (?1, ?2, 'asaas', ?3, ?4, ?5, ?6, ?7, 'pending', ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?15)`,
    )
      .bind(
        id,
        booking.code,
        payment.id,
        customerId,
        method,
        installments,
        amountCents,
        payment.invoiceUrl || null,
        pix?.payload || null,
        pix?.encodedImage || null,
        pix?.expirationDate || null,
        payment.bankSlipUrl || null,
        payment.identificationField || payment.nossoNumero || null,
        externalReference,
        createdAt,
      )
      .run();

    const row = await env.DB.prepare("SELECT * FROM payment_transactions WHERE id = ?1").bind(id).first();
    return json({ transaction: safeTransaction(row), paid: false }, 201);
  } catch (cause) {
    if (cause instanceof AsaasError) {
      const publicError = cause.toPublic();
      // Erros de validação do Asaas (4xx) não são falhas do nosso servidor: devolve 4xx para o cliente.
      const httpStatus = publicError.status >= 400 && publicError.status < 500 ? publicError.status : 502;
      return json({ error: publicError.message, code: publicError.code, status: publicError.status, diagnosis: publicError.diagnosis }, httpStatus);
    }
    return error(cause instanceof Error ? cause.message : "Não foi possível criar a cobrança.", 502);
  }
}
