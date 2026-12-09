import { error, isAdmin, json } from "../_lib.js";

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  if (!env.DB) return error("Banco não configurado.", 503);
  const url = new URL(request.url);
  const search = String(url.searchParams.get("search") || "").trim();
  const like = `%${search}%`;
  const result = await env.DB.prepare(`
    SELECT phone, MAX(customer_name) AS customer_name, COUNT(*) AS booking_count,
      MAX(created_at) AS last_created_at,
      SUM(CASE WHEN status IN ('confirmed','payment_review') THEN payment_cents ELSE 0 END) AS paid_cents,
      GROUP_CONCAT(DISTINCT pet_name) AS pets
    FROM bookings
    WHERE (?1 = '' OR customer_name LIKE ?2 OR phone LIKE ?2)
    GROUP BY phone ORDER BY last_created_at DESC LIMIT 300
  `).bind(search, like).all();
  return json({ clients: (result.results || []).map((row) => ({
    phone: row.phone,
    name: row.customer_name,
    bookingCount: Number(row.booking_count || 0),
    lastCreatedAt: row.last_created_at,
    paidCents: Number(row.paid_cents || 0),
    pets: String(row.pets || "").split(",").filter(Boolean),
  })) });
}
