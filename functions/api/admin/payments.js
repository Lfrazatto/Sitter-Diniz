import { asaasRequest, error, isAdmin, json, now, paymentConfig } from "../_lib.js";

export async function onRequestPost({ request, env }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  const config = paymentConfig(env);
  if (!config.configured) return json({ ok: false, status: "incomplete", environment: config.environment, message: "Cadastre ASAAS_API_KEY como secret do Cloudflare Pages." });
  try {
    const account = await asaasRequest(env, "/myAccount", { method: "GET" });
    return json({ ok: true, status: "connected", environment: config.environment, testedAt: now(), account: { name: account.name || account.company || null, email: account.email || null, walletId: account.walletId || null } });
  } catch (cause) {
    return json({ ok: false, status: "invalid", environment: config.environment, testedAt: now(), message: cause instanceof Error ? cause.message : "Não foi possível validar o gateway." });
  }
}

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  if (!env.DB) return error("Banco não configurado.", 503);
  const url = new URL(request.url);
  if (url.searchParams.get("test") === "1") {
    const config = paymentConfig(env);
    if (!config.configured) return json({ ok: false, status: "incomplete", environment: config.environment, message: "Cadastre ASAAS_API_KEY como secret do Cloudflare Pages." });
    try {
      const account = await asaasRequest(env, "/myAccount", { method: "GET" });
      return json({ ok: true, status: "connected", environment: config.environment, testedAt: now(), account: { name: account.name || account.company || null, email: account.email || null, walletId: account.walletId || null } });
    } catch (cause) {
      return json({ ok: false, status: "invalid", environment: config.environment, testedAt: now(), message: cause instanceof Error ? cause.message : "Não foi possível validar o gateway." });
    }
  }
  const status = String(url.searchParams.get("status") || "").trim();
  const method = String(url.searchParams.get("method") || "").trim();
  const filters = [];
  const values = [];
  if (status) { filters.push(`p.status = ?${values.length + 1}`); values.push(status); }
  if (method) { filters.push(`p.method = ?${values.length + 1}`); values.push(method); }
  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const result = await env.DB.prepare(`SELECT p.*, b.customer_name, b.service_label, b.appointment_date, b.appointment_time FROM payment_transactions p LEFT JOIN bookings b ON b.code = p.booking_code ${where} ORDER BY p.created_at DESC LIMIT 300`).bind(...values).all();
  const transactions = (result.results || []).map((row) => ({ id: row.id, bookingCode: row.booking_code, customerName: row.customer_name, serviceLabel: row.service_label, appointmentDate: row.appointment_date, appointmentTime: row.appointment_time, method: row.method, installments: row.installments, amountCents: row.amount_cents, status: row.status, providerPaymentId: row.provider_payment_id, createdAt: row.created_at, updatedAt: row.updated_at }));
  return json({ transactions });
}
