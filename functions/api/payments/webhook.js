import { confirmBooking, error, json, now, paymentStatusFromAsaas, readJson } from "../_lib.js";
import { scheduleEmailEvent } from "../_email.js";

export async function onRequestPost({ request, env, ctx }) {
  const expected = String(env.ASAAS_WEBHOOK_TOKEN || "");
  if (!expected || request.headers.get("asaas-access-token") !== expected) return error("Webhook não autorizado.", 401);
  if (!env.DB) return error("Banco não configurado.", 503);
  const body = await readJson(request);
  const payment = body?.payment;
  const event = String(body?.event || "");
  if (!payment?.id || !event) return error("Evento inválido.");
  const eventId = String(body.id || `${event}-${payment.id}-${payment.status || "unknown"}`);
  const row = await env.DB.prepare("SELECT * FROM payment_transactions WHERE provider = 'asaas' AND provider_payment_id = ?1 LIMIT 1").bind(payment.id).first();
  if (!row) return json({ received: true, ignored: true });
  if (row.last_event_id === eventId) return json({ received: true, duplicate: true });
  const status = paymentStatusFromAsaas(event, payment);
  const updatedAt = now();
  await env.DB.prepare("UPDATE payment_transactions SET status = ?1, last_event_id = ?2, updated_at = ?3 WHERE id = ?4").bind(status, eventId, updatedAt, row.id).run();
  if (status === "approved") {
    await confirmBooking(env, row.booking_code, { paid: true });
    await scheduleEmailEvent(ctx, env, row.booking_code, "booking_confirmed");
    await scheduleEmailEvent(ctx, env, row.booking_code, "payment_confirmed");
  } else if (["refused", "expired", "cancelled", "refunded", "refund_pending"].includes(status)) {
    await env.DB.prepare("UPDATE bookings SET payment_status = ?1, updated_at = ?2 WHERE code = ?3 AND status IN ('awaiting_payment', 'cancelled')").bind(status, updatedAt, row.booking_code).run();
  }
  return json({ received: true });
}
