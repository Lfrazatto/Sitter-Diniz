import { now } from "./_lib.js";
import { scheduleEmailEvent } from "./_email.js";

/**
 * Reembolsos na InfinitePay.
 *
 * A API oficial do Checkout Integrado só cria links e consulta status:
 * estorno e cancelamento são feitos exclusivamente pelo App ou pela Conta Web.
 * Portanto o sistema registra o pedido de reembolso, avisa a administração e
 * só marca "reembolso concluído" depois da confirmação humana no painel.
 */

const PAID_OR_PENDING = ["approved", "refund_pending", "refunded", "review"];

export async function findPaidTransaction(env, bookingCode) {
  return env.DB.prepare(
    `SELECT * FROM payment_transactions
      WHERE booking_code = ?1 AND status IN (${PAID_OR_PENDING.map((_, index) => `?${index + 2}`).join(", ")})
      ORDER BY created_at DESC LIMIT 1`,
  )
    .bind(bookingCode, ...PAID_OR_PENDING)
    .first();
}

/** Registra o pedido de reembolso (manual) e libera o horário. */
export async function requestRefund(env, ctx, bookingCode, reason, requestedBy = "admin") {
  const booking = await env.DB.prepare("SELECT payment_status, status FROM bookings WHERE code = ?1 LIMIT 1").bind(bookingCode).first();
  const row = await findPaidTransaction(env, bookingCode);
  const updatedAt = now();
  if (!row) {
    return {
      status: "not_paid",
      message: booking?.payment_status === "paid"
        ? "O pagamento foi marcado manualmente como recebido e não há cobrança online vinculada. Confira o comprovante antes de devolver o valor."
        : "Nenhum pagamento aprovado foi encontrado; não há valor a estornar.",
    };
  }
  if (row.status === "refunded" || row.refund_status === "refunded") {
    return { status: "refunded", message: "Este pagamento já foi reembolsado.", receiptUrl: row.refund_receipt_url || null };
  }

  const message = row.provider === "infinitepay"
    ? "A InfinitePay não oferece estorno pela API. Abra o App ou a Conta Web, faça o estorno da venda e depois clique em “Concluir reembolso” no painel."
    : "Pagamento registrado manualmente (presencial/InfiniteTap). Faça a devolução combinada com o cliente e depois conclua o reembolso no painel.";

  await env.DB.prepare(
    `UPDATE payment_transactions
        SET status = 'refund_pending', refund_status = 'refund_pending',
            refund_requested_at = COALESCE(refund_requested_at, ?1), refund_error = ?2, updated_at = ?1
      WHERE id = ?3`,
  )
    .bind(updatedAt, message, row.id)
    .run();
  await env.DB.prepare("UPDATE bookings SET payment_status = 'refund_pending', updated_at = ?1 WHERE code = ?2").bind(updatedAt, bookingCode).run();
  await env.DB.prepare("INSERT INTO admin_audit (id, action, booking_code, created_at) VALUES (?1, ?2, ?3, ?4)")
    .bind(crypto.randomUUID(), `refund_requested_${requestedBy}`, bookingCode, updatedAt)
    .run();
  if (ctx?.waitUntil) ctx.waitUntil(scheduleEmailEvent(ctx, env, bookingCode, "refund_requested"));

  return { status: "manual_required", message, transactionId: row.id };
}

/** Conclui o reembolso depois da confirmação humana. */
export async function completeRefund(env, ctx, bookingCode, { note, receiptUrl } = {}) {
  const row = await findPaidTransaction(env, bookingCode);
  if (!row) return { status: "not_found", message: "Nenhuma cobrança encontrada para este agendamento." };
  const updatedAt = now();
  await env.DB.prepare(
    `UPDATE payment_transactions
        SET status = 'refunded', refund_status = 'refunded', refund_receipt_url = ?1,
            refund_error = ?2, refunded_at = COALESCE(refunded_at, ?3), updated_at = ?3
      WHERE id = ?4`,
  )
    .bind(receiptUrl || null, note || null, updatedAt, row.id)
    .run();
  await env.DB.prepare("UPDATE bookings SET payment_status = 'refunded', updated_at = ?1 WHERE code = ?2").bind(updatedAt, bookingCode).run();
  await env.DB.prepare("INSERT INTO admin_audit (id, action, booking_code, created_at) VALUES (?1, 'refund_completed', ?2, ?3)")
    .bind(crypto.randomUUID(), bookingCode, updatedAt)
    .run();
  if (ctx?.waitUntil) ctx.waitUntil(scheduleEmailEvent(ctx, env, bookingCode, "payment_refunded"));
  return { status: "refunded", message: "Reembolso registrado como concluído.", receiptUrl: receiptUrl || null };
}

/** Compatibilidade: usado pelo cancelamento do cliente e pela administração. */
export async function refundPaidBooking(env, bookingCode, reason, requestedBy = "admin") {
  const booking = await env.DB.prepare("SELECT payment_status FROM bookings WHERE code = ?1 LIMIT 1").bind(bookingCode).first();
  if (!booking || booking.payment_status !== "paid") {
    return { status: "not_paid", message: "Não havia pagamento aprovado para estornar." };
  }
  return requestRefund(env, null, bookingCode, reason, requestedBy);
}
