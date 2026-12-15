import { isAdmin, error, json, now, readJson } from "../_lib.js";
import { scheduleEmailEvent } from "../_email.js";
import { AVAILABILITY, isClosedDate, publicHoursText, slotsForDate } from "../_availability.js";

const brazilToday = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);

async function sundayBookings(env, { from = brazilToday(), limit = 300 } = {}) {
  const result = await env.DB.prepare(
    `SELECT code, customer_name, phone, pet_name, service_label, appointment_date, appointment_time, appointment_times_json,
            total_cents, payment_cents, status, payment_status, created_at
       FROM bookings
      WHERE appointment_date >= ?1
        AND status NOT IN ('cancelled', 'expired', 'refused')
        AND CAST(strftime('%w', appointment_date) AS INTEGER) = 0
      ORDER BY appointment_date ASC, appointment_time ASC
      LIMIT ?2`,
  )
    .bind(from, limit)
    .all();
  return (result.results || []).map((row) => {
    let times = [];
    try {
      times = JSON.parse(row.appointment_times_json || "[]");
    } catch {
      times = row.appointment_time ? [row.appointment_time] : [];
    }
    return {
      code: row.code,
      customerName: row.customer_name,
      phone: row.phone,
      petName: row.pet_name,
      serviceLabel: row.service_label,
      date: row.appointment_date,
      times: times.length ? times : [row.appointment_time],
      totalCents: row.total_cents,
      paymentCents: row.payment_cents,
      status: row.status,
      paymentStatus: row.payment_status,
      createdAt: row.created_at,
      paid: row.payment_status === "paid",
    };
  });
}

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  if (!env.DB) return error("Banco não configurado.", 503);
  const bookings = await sundayBookings(env);
  return json({
    bookings,
    total: bookings.length,
    paidCount: bookings.filter((item) => item.paid).length,
    rules: {
      closedWeekdays: AVAILABILITY.closedWeekdays,
      weekday: { start: AVAILABILITY.weekdayStart, end: AVAILABILITY.weekdayEnd },
      saturday: { start: AVAILABILITY.saturdayStart, lastStart: AVAILABILITY.saturdayLastStart },
      hoursText: publicHoursText(),
      weekdaySlots: slotsForDate("2026-12-21").length,
      saturdaySlots: slotsForDate("2026-12-19").length,
    },
    refundPolicy: "O dinheiro não é devolvido automaticamente. Reservas pagas ficam com o pagamento em “reembolso pendente” para você processar no app da InfinitePay e registrar no painel.",
  });
}

export async function onRequestPost({ request, env, ctx }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  if (!env.DB) return error("Banco não configurado.", 503);
  const body = await readJson(request);
  const requested = Array.isArray(body?.codes) ? [...new Set(body.codes.map((code) => String(code).trim().toUpperCase()).filter(Boolean))] : [];
  if (!requested.length) return error("Selecione ao menos um agendamento de domingo.");

  const cancelled = [];
  const skipped = [];
  const updatedAt = now();
  for (const code of requested) {
    const row = await env.DB.prepare("SELECT * FROM bookings WHERE code = ?1 LIMIT 1").bind(code).first();
    if (!row) { skipped.push({ code, reason: "não encontrado" }); continue; }
    if (!isClosedDate(row.appointment_date)) { skipped.push({ code, reason: "a data não é domingo" }); continue; }
    if (["cancelled", "expired", "refused"].includes(row.status)) { skipped.push({ code, reason: "já está encerrado" }); continue; }
    await env.DB.prepare(
      `UPDATE bookings
          SET status = 'cancelled', cancellation_reason = 'closed_sunday', cancelled_at = ?1, updated_at = ?1,
              payment_status = CASE WHEN payment_status = 'paid' THEN 'refund_pending' ELSE payment_status END
        WHERE code = ?2`,
    )
      .bind(updatedAt, code)
      .run();
    await env.DB.prepare("INSERT INTO admin_audit (id, action, booking_code, created_at) VALUES (?1, 'cancel_sunday_booking', ?2, ?3)")
      .bind(crypto.randomUUID(), code, updatedAt)
      .run();
    await scheduleEmailEvent(ctx, env, code, "booking_cancelled");
    cancelled.push({ code, paid: row.payment_status === "paid", refundPending: row.payment_status === "paid" });
  }

  return json({
    cancelled,
    skipped,
    message: `${cancelled.length} agendamento(s) de domingo cancelado(s). ${cancelled.filter((item) => item.refundPending).length} pago(s) ficaram com reembolso pendente para você processar manualmente.`,
  });
}
