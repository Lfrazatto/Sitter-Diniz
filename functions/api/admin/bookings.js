import { confirmBooking, error, isAdmin, json, now, publicBooking, readJson } from "../_lib.js";
import { scheduleEmailEvent } from "../_email.js";

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  if (!env.DB) return error("Banco não configurado.", 503);
  const result = await env.DB.prepare("SELECT * FROM bookings ORDER BY appointment_date ASC, appointment_time ASC, created_at DESC LIMIT 300").all();
  return json({ bookings: (result.results || []).map(publicBooking) });
}

export async function onRequestPatch({ request, env, ctx }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  if (!env.DB) return error("Banco não configurado.", 503);
  const body = await readJson(request);
  const code = String(body?.code || "").trim().toUpperCase();
  const action = String(body?.action || "");
  if (!code || !["cancel", "delete", "mark_paid", "mark_confirmed"].includes(action)) return error("Ação administrativa inválida.");
  const row = await env.DB.prepare("SELECT * FROM bookings WHERE code = ?1 LIMIT 1").bind(code).first();
  if (!row) return error("Agendamento não encontrado.", 404);
  const updatedAt = now();

  if (action === "delete") {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO admin_audit (id, action, booking_code, created_at) VALUES (?1, 'delete_booking', ?2, ?3)").bind(crypto.randomUUID(), code, updatedAt),
      env.DB.prepare("DELETE FROM payment_transactions WHERE booking_code = ?1").bind(code),
      env.DB.prepare("DELETE FROM bookings WHERE code = ?1").bind(code),
    ]);
    return json({ deleted: true, code });
  }

  if (action === "cancel") {
    await env.DB.prepare("UPDATE bookings SET status = 'cancelled', cancellation_reason = 'cancelled_by_admin', cancelled_at = ?1, updated_at = ?1 WHERE code = ?2").bind(updatedAt, code).run();
    await env.DB.prepare("INSERT INTO admin_audit (id, action, booking_code, created_at) VALUES (?1, 'cancel_booking', ?2, ?3)").bind(crypto.randomUUID(), code, updatedAt).run();
    await scheduleEmailEvent(ctx, env, code, "booking_cancelled");
    return json({ booking: { ...publicBooking(row), status: "cancelled", cancelledAt: updatedAt } });
  }

  // Pagamento recebido: é somente aqui que a reserva passa a existir como confirmada.
  const confirmed = await confirmBooking(env, code, { paid: true });
  await scheduleEmailEvent(ctx, env, code, "booking_confirmed");
  await scheduleEmailEvent(ctx, env, code, "payment_confirmed");
  await env.DB.batch([
    env.DB.prepare("INSERT INTO admin_audit (id, action, booking_code, created_at) VALUES (?1, ?2, ?3, ?4)").bind(crypto.randomUUID(), action, code, updatedAt),
    env.DB.prepare("UPDATE payment_transactions SET status = 'approved', updated_at = ?1 WHERE booking_code = ?2 AND status = 'pending'").bind(updatedAt, code),
  ]);
  return json({ booking: publicBooking(confirmed) });
}
