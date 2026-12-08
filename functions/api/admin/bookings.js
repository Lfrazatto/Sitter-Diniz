import { error, isAdmin, json, now, readJson, safeBooking } from "../_lib.js";

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  if (!env.DB) return error("Banco não configurado.", 503);
  const result = await env.DB.prepare("SELECT * FROM bookings ORDER BY appointment_date ASC, appointment_time ASC, created_at DESC LIMIT 200").all();
  return json({ bookings: (result.results || []).map(safeBooking) });
}

export async function onRequestPatch({ request, env }) {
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
    return json({ booking: { ...safeBooking(row), status: "cancelled", cancelledAt: updatedAt } });
  }
  const status = action === "mark_confirmed" ? "confirmed" : row.status === "pending_payment" ? "confirmed" : row.status;
  await env.DB.prepare("UPDATE bookings SET payment_status = 'paid', status = ?1, updated_at = ?2 WHERE code = ?3").bind(status, updatedAt, code).run();
  await env.DB.prepare("INSERT INTO admin_audit (id, action, booking_code, created_at) VALUES (?1, ?2, ?3, ?4)").bind(crypto.randomUUID(), action, code, updatedAt).run();
  return json({ booking: { ...safeBooking(row), paymentStatus: "paid", status } });
}
