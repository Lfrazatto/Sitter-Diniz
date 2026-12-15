import { error, expireStaleHolds, json, now, normalizePhone, publicBooking, readJson, sha256Hex } from "./_lib.js";
import { InfinitePayError, applyPaymentOutcome, checkPayment, createCheckoutLink, ensurePaymentSchema, infinitepayConfig } from "./_infinitepay.js";
import { queueRefundReminders, retryPendingEmails } from "./_email.js";

const METHODS = new Set(["CHECKOUT", "PIX", "CREDIT_CARD"]);

const safeTransaction = (row) =>
  row && {
    id: row.id,
    bookingCode: row.booking_code,
    provider: row.provider,
    method: row.method,
    installments: row.installments,
    amountCents: row.amount_cents,
    status: row.status,
    checkoutUrl: row.invoice_url,
    transactionNsu: row.provider_transaction_nsu || null,
    slug: row.provider_slug || null,
    captureMethod: row.capture_method || null,
    confirmationMode: row.confirmation_mode || null,
    orderNsu: row.external_reference,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

async function loadBookingByToken(env, token) {
  if (!token) return null;
  return env.DB.prepare("SELECT * FROM bookings WHERE hold_token_hash = ?1 LIMIT 1").bind(await sha256Hex(token)).first();
}

/** Confirma o pagamento consultando o status real na InfinitePay. */
async function verifyTransaction(env, ctx, row) {
  const config = infinitepayConfig(env);
  if (!config.configured || !row?.provider_slug || !row?.provider_transaction_nsu) return null;
  try {
    const check = await checkPayment(env, { orderNsu: row.external_reference, transactionNsu: row.provider_transaction_nsu, slug: row.provider_slug });
    if (check.skipped || !check.paid) return null;
    return applyPaymentOutcome(env, ctx, row, {
      status: "approved",
      source: "payment_check",
      event: "payment_check",
      slug: row.provider_slug,
      transactionNsu: row.provider_transaction_nsu,
      captureMethod: check.captureMethod,
      installments: check.installments,
      amountCents: check.amount,
      paidAmount: check.paidAmount,
    });
  } catch (cause) {
    console.log(`[infinitepay] consulta de status ignorada para ${row.id}: ${cause instanceof Error ? cause.message : "erro"}`);
    return null;
  }
}

export async function onRequestGet({ request, env, ctx }) {
  if (!env.DB) return error("Banco não configurado.", 503);
  await ensurePaymentSchema(env);
  await retryPendingEmails(env, 3);
  await queueRefundReminders(env, ctx);
  const url = new URL(request.url);
  const token = String(url.searchParams.get("token") || "").trim();
  const order = String(url.searchParams.get("order") || "").trim();
  const slug = String(url.searchParams.get("slug") || "").trim();
  const transaction = String(url.searchParams.get("transaction") || "").trim();
  const code = String(url.searchParams.get("code") || "").trim().toUpperCase();
  const phone = normalizePhone(url.searchParams.get("phone"));

  await expireStaleHolds(env);

  const booking = token
    ? await loadBookingByToken(env, token)
    : code && phone.length >= 10
      ? await env.DB.prepare("SELECT * FROM bookings WHERE code = ?1 AND phone = ?2 LIMIT 1").bind(code, phone).first()
      : null;
  if (!booking) return error("Pedido de reserva não encontrado.", 404);

  const config = infinitepayConfig(env);

  // Retorno do checkout: slug + transaction_nsu permitem validar o pagamento de verdade.
  if (slug && transaction && config.configured) {
    const row = order
      ? await env.DB.prepare("SELECT * FROM payment_transactions WHERE external_reference = ?1 LIMIT 1").bind(order).first()
      : await env.DB.prepare("SELECT * FROM payment_transactions WHERE booking_code = ?1 AND status = 'pending' ORDER BY created_at DESC LIMIT 1").bind(booking.code).first();
    if (row && row.booking_code === booking.code) {
      try {
        const check = await checkPayment(env, { orderNsu: row.external_reference, transactionNsu: transaction, slug });
        if (check.paid) {
          await applyPaymentOutcome(env, ctx, row, {
            status: "approved",
            source: "return",
            event: "redirect_return",
            slug,
            transactionNsu: transaction,
            captureMethod: check.captureMethod,
            installments: check.installments,
            amountCents: check.amount,
            paidAmount: check.paidAmount,
          });
        } else if (row.status === "pending") {
          await env.DB.prepare("UPDATE payment_transactions SET provider_slug = ?1, provider_transaction_nsu = ?2, updated_at = ?3 WHERE id = ?4")
            .bind(slug, transaction, now(), row.id)
            .run();
        }
      } catch (cause) {
        console.log(`[infinitepay] retorno não validado: ${cause instanceof Error ? cause.message : "erro"}`);
      }
    }
  }

  const fresh = await env.DB.prepare("SELECT * FROM bookings WHERE code = ?1 LIMIT 1").bind(booking.code).first();
  const result = await env.DB.prepare("SELECT * FROM payment_transactions WHERE booking_code = ?1 ORDER BY created_at DESC").bind(booking.code).all();
  const transactions = result.results || [];

  // Reconciliação leve: só consulta o que já tem slug + transaction_nsu.
  if (fresh.status === "awaiting_payment" && config.configured) {
    for (const row of transactions.filter((item) => item.status === "pending" && item.provider_slug && item.provider_transaction_nsu).slice(0, 2)) {
      const last = Date.parse(row.updated_at || row.created_at || 0);
      if (Number.isFinite(last) && Date.now() - last < 5000) continue;
      await verifyTransaction(env, ctx, row);
    }
  }

  const current = await env.DB.prepare("SELECT * FROM bookings WHERE code = ?1 LIMIT 1").bind(booking.code).first();
  const latest = await env.DB.prepare("SELECT * FROM payment_transactions WHERE booking_code = ?1 ORDER BY created_at DESC").bind(booking.code).all();
  const confirmed = current.status === "confirmed" || current.status === "payment_review";
  return json({
    status: current.status,
    paymentStatus: current.payment_status,
    expiresAt: current.hold_expires_at || null,
    paid: current.payment_status === "paid",
    confirmed,
    booking: confirmed ? publicBooking(current) : null,
    gateway: { provider: "infinitepay", configured: config.configured, apiKeyConfigured: config.apiKeyConfigured },
    transactions: (latest.results || []).map(safeTransaction),
  });
}

export async function onRequestPost({ request, env, ctx }) {
  if (!env.DB) return error("Banco não configurado.", 503);
  await ensurePaymentSchema(env);
  const body = await readJson(request);
  const token = String(body?.token || "").trim();
  const method = String(body?.method || "CHECKOUT").toUpperCase();
  if (!token || !METHODS.has(method)) return error("Informe o pedido de reserva e uma forma de pagamento válida.");

  const booking = await loadBookingByToken(env, token);
  if (!booking) return error("Pedido de reserva não encontrado. Faça o agendamento novamente.", 404);
  if (booking.status === "confirmed" || booking.status === "payment_review") return json({ paid: true, booking: publicBooking(booking) });
  if (booking.status !== "awaiting_payment") return error("O prazo deste pedido expirou. Faça um novo agendamento.", 410);
  if (booking.hold_expires_at && Date.parse(booking.hold_expires_at) <= Date.now()) return error("O prazo de pagamento expirou. Faça um novo agendamento.", 410);

  const config = infinitepayConfig(env);
  if (!config.configured) {
    return json(
      {
        error: "O pagamento online está temporariamente indisponível. Fale com a Mariana pelo WhatsApp para reservar.",
        code: "payment_unavailable",
        whatsapp: "https://wa.me/5511933753207",
      },
      503,
    );
  }

  const amountCents = Number(booking.total_cents);
  if (!Number.isInteger(amountCents) || amountCents < 100) return error("O valor mínimo aceito pela InfinitePay é R$ 1,00.", 422);

  // Reaproveita o link já criado para esta reserva e método (evita links duplicados).
  const existing = await env.DB.prepare(
    "SELECT * FROM payment_transactions WHERE booking_code = ?1 AND method = ?2 AND status = 'pending' AND invoice_url IS NOT NULL ORDER BY created_at DESC LIMIT 1",
  )
    .bind(booking.code, method)
    .first();
  if (existing) return json({ transaction: safeTransaction(existing), checkoutUrl: existing.invoice_url, paid: false });

  const orderNsu = `${booking.code}-${method === "PIX" ? "PIX" : method === "CREDIT_CARD" ? "CARD" : "CHK"}-${Date.now().toString(36).toUpperCase()}`;
  const createdAt = now();
  const id = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO payment_transactions (id, booking_code, provider, method, installments, amount_cents, status, external_reference, created_at, updated_at)
     VALUES (?1, ?2, 'infinitepay', ?3, 1, ?4, 'pending', ?5, ?6, ?6)`,
  )
    .bind(id, booking.code, method, amountCents, orderNsu, createdAt)
    .run();

  try {
    const link = await createCheckoutLink(env, { booking, orderNsu, token, method, expiresAt: booking.hold_expires_at || undefined });
    await env.DB.prepare("UPDATE payment_transactions SET invoice_url = ?1, updated_at = ?2 WHERE id = ?3").bind(link.url, now(), id).run();
    const row = await env.DB.prepare("SELECT * FROM payment_transactions WHERE id = ?1").bind(id).first();
    return json({ transaction: safeTransaction(row), checkoutUrl: link.url, optionsApplied: link.optionsApplied, paid: false }, 201);
  } catch (cause) {
    await env.DB.prepare("UPDATE payment_transactions SET status = 'error', updated_at = ?1 WHERE id = ?2").bind(now(), id).run();
    if (cause instanceof InfinitePayError) {
      const publicError = cause.toPublic();
      const httpStatus = publicError.status >= 400 && publicError.status < 500 ? publicError.status : 502;
      return json({ error: publicError.message, code: publicError.code, status: publicError.status, diagnosis: publicError.diagnosis }, httpStatus);
    }
    return error(cause instanceof Error ? cause.message : "Não foi possível criar a cobrança.", 502);
  }
}
