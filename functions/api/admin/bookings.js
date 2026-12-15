import { confirmBooking, ensureBookingExtras, error, isAdmin, json, now, publicBooking, readJson } from "../_lib.js";
import { scheduleEmailEvent } from "../_email.js";
import { ensurePaymentSchema } from "../_infinitepay.js";
import { requestRefund } from "../_refund.js";

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  if (!env.DB) return error("Banco não configurado.", 503);
  const result = await env.DB.prepare("SELECT * FROM bookings ORDER BY appointment_date ASC, appointment_time ASC, created_at DESC LIMIT 300").all();
  return json({ bookings: (result.results || []).map(publicBooking) });
}

export async function onRequestPatch({ request, env, ctx }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  if (!env.DB) return error("Banco não configurado.", 503);
  await ensurePaymentSchema(env);
  const body = await readJson(request);
  const code = String(body?.code || "").trim().toUpperCase();
  const action = String(body?.action || "");
  if (!code || !["cancel", "delete", "mark_paid", "mark_confirmed", "mark_completed"].includes(action)) return error("Ação administrativa inválida.");
  await ensureBookingExtras(env);
  const row = await env.DB.prepare("SELECT * FROM bookings WHERE code = ?1 LIMIT 1").bind(code).first();
  if (!row) return error("Agendamento não encontrado.", 404);
  const updatedAt = now();

  if (action === "mark_completed") {
    if (row.status === "cancelled") return error("Reserva cancelada não pode ser concluída.", 409);
    if (row.completed_at) return json({ booking: publicBooking(row), message: "Este atendimento já estava marcado como concluído." });
    await env.DB.prepare("UPDATE bookings SET completed_at = ?1, updated_at = ?1 WHERE code = ?2").bind(updatedAt, code).run();
    await env.DB.prepare("INSERT INTO admin_audit (id, action, booking_code, created_at) VALUES (?1, 'complete_booking', ?2, ?3)").bind(crypto.randomUUID(), code, updatedAt).run();
    await scheduleEmailEvent(ctx, env, code, "tutor_review_invite");
    return json({ booking: publicBooking({ ...row, completed_at: updatedAt }), message: row.email ? "Atendimento concluído. O convite de avaliação foi enviado para o e-mail do tutor." : "Atendimento concluído. Não há e-mail do tutor cadastrado para enviar o convite." });
  }

  if (action === "delete") {
    if (["paid", "refund_pending"].includes(row.payment_status)) return error("Cancele o atendimento primeiro para solicitar o reembolso antes de apagar o registro.", 409);
    await env.DB.batch([
      env.DB.prepare("INSERT INTO admin_audit (id, action, booking_code, created_at) VALUES (?1, 'delete_booking', ?2, ?3)").bind(crypto.randomUUID(), code, updatedAt),
      env.DB.prepare("DELETE FROM payment_transactions WHERE booking_code = ?1").bind(code),
      env.DB.prepare("DELETE FROM bookings WHERE code = ?1").bind(code),
    ]);
    return json({ deleted: true, code });
  }

  if (action === "cancel") {
    if (row.status === "cancelled") return json({ booking: publicBooking(row), message: "Esse agendamento já está cancelado." });
    let cancellationMessage = "Atendimento cancelado; não havia pagamento aprovado para estornar.";
    if (row.payment_status === "paid" || row.status === "confirmed" || row.status === "payment_review") {
      const refund = await requestRefund(env, ctx, code, "Cancelamento solicitado pela administração", "admin");
      cancellationMessage = refund.message;
    }
    await env.DB.prepare(
      "UPDATE bookings SET status = 'cancelled', cancellation_reason = 'cancelled_by_admin', cancelled_at = ?1, updated_at = ?1, payment_status = CASE WHEN payment_status = 'paid' THEN 'refund_pending' ELSE payment_status END WHERE code = ?2",
    )
      .bind(updatedAt, code)
      .run();
    await env.DB.prepare("INSERT INTO admin_audit (id, action, booking_code, created_at) VALUES (?1, 'cancel_booking', ?2, ?3)").bind(crypto.randomUUID(), code, updatedAt).run();
    await scheduleEmailEvent(ctx, env, code, "booking_cancelled");
    return json({ booking: { ...publicBooking(row), status: "cancelled", cancelledAt: updatedAt, paymentStatus: row.payment_status === "paid" ? "refund_pending" : row.payment_status }, message: cancellationMessage });
  }

  // Confirmação administrativa: registra uma transação própria (confirmation_mode = admin),
  // separada da confirmação automática da operadora, e deixa rastro na auditoria.
  if (row.payment_status === "paid") return json({ booking: publicBooking(row), message: "Este agendamento já está pago." });
  const createdAt = now();
  await env.DB.prepare(
    `INSERT INTO payment_transactions (id, booking_code, provider, method, installments, amount_cents, status, confirmation_mode, external_reference, provider_events, created_at, updated_at)
     VALUES (?1, ?2, 'manual', 'Confirmação administrativa', 1, ?3, 'approved', 'admin', ?4, ?5, ?6, ?6)`,
  )
    .bind(
      crypto.randomUUID(),
      code,
      Number(row.total_cents),
      `admin-${code}-${Date.now().toString(36).toUpperCase()}`,
      JSON.stringify([{ at: createdAt, event: "admin_confirmation", status: "approved", source: "admin" }]),
      createdAt,
    )
    .run();
  const confirmed = await confirmBooking(env, code, { paid: true });
  await scheduleEmailEvent(ctx, env, code, "booking_confirmed");
  await scheduleEmailEvent(ctx, env, code, "payment_confirmed");
  await env.DB.prepare("INSERT INTO admin_audit (id, action, booking_code, created_at) VALUES (?1, ?2, ?3, ?4)").bind(crypto.randomUUID(), action === "mark_confirmed" ? "mark_confirmed" : "mark_paid", code, updatedAt).run();
  return json({ booking: publicBooking(confirmed), message: "Pagamento confirmado manualmente e registrado como confirmação administrativa." });
}
