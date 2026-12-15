import { error, isAdmin, json } from "../_lib.js";
import { queueRefundReminders } from "../_email.js";

export async function onRequestGet({ request, env, ctx }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  if (!env.DB) return error("Banco não configurado.", 503);
  await queueRefundReminders(env, ctx);

  const today = new Date().toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  const [counts, monthTotals, services, recent] = await Promise.all([
    env.DB.prepare(`SELECT
      SUM(CASE WHEN status IN ('confirmed','payment_review') AND appointment_date = ?1 THEN 1 ELSE 0 END) AS today_count,
      SUM(CASE WHEN status IN ('confirmed','payment_review') AND appointment_date >= ?1 THEN 1 ELSE 0 END) AS upcoming_count,
      SUM(CASE WHEN status = 'awaiting_payment' THEN 1 ELSE 0 END) AS pending_count,
      SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) AS confirmed_count,
      SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_count,
      SUM(CASE WHEN payment_status = 'refund_pending' THEN 1 ELSE 0 END) AS refund_count,
      SUM(CASE WHEN payment_status = 'refused' THEN 1 ELSE 0 END) AS failed_count,
      COUNT(DISTINCT phone) AS customer_count
      FROM bookings`).bind(today).first(),
    env.DB.prepare(`SELECT
      COALESCE(SUM(CASE WHEN b.status IN ('confirmed','payment_review') AND b.payment_status IN ('approved','paid') THEN b.payment_cents ELSE 0 END), 0) AS received_cents,
      COALESCE(SUM(CASE WHEN b.status IN ('confirmed','payment_review') THEN b.payment_cents ELSE 0 END), 0) AS estimated_cents,
      COALESCE(SUM(CASE WHEN b.status = 'awaiting_payment' THEN b.payment_cents ELSE 0 END), 0) AS pending_cents
      FROM bookings b WHERE substr(b.appointment_date, 1, 7) = ?1`).bind(month).first(),
    env.DB.prepare(`SELECT service_label, COUNT(*) AS count, COALESCE(SUM(payment_cents), 0) AS cents
      FROM bookings WHERE status IN ('confirmed','payment_review') GROUP BY service_label ORDER BY count DESC LIMIT 8`).all(),
    env.DB.prepare(`SELECT id, action, booking_code, created_at FROM admin_audit ORDER BY created_at DESC LIMIT 12`).all(),
  ]);

  const activities = (recent.results || []).map((row) => ({ id: row.id, type: row.action, bookingCode: row.booking_code, createdAt: row.created_at }));
  return json({
    today,
    month,
    counts: {
      today: Number(counts?.today_count || 0),
      upcoming: Number(counts?.upcoming_count || 0),
      pending: Number(counts?.pending_count || 0),
      confirmed: Number(counts?.confirmed_count || 0),
      cancelled: Number(counts?.cancelled_count || 0),
      refunds: Number(counts?.refund_count || 0),
      failed: Number(counts?.failed_count || 0),
      customers: Number(counts?.customer_count || 0),
    },
    totals: {
      receivedCents: Number(monthTotals?.received_cents || 0),
      estimatedCents: Number(monthTotals?.estimated_cents || 0),
      pendingCents: Number(monthTotals?.pending_cents || 0),
    },
    popularServices: (services.results || []).map((row) => ({ label: row.service_label, count: Number(row.count || 0), cents: Number(row.cents || 0) })),
    activities,
  });
}
