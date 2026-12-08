import { bookingCode, configuredServices, error, json, normalizePhone, now, pixPayload, privateSetting, randomToken, readJson, safeBooking } from "./_lib.js";

function publicBooking(row, paymentPayload) {
  return { ...safeBooking(row), pixPayload: paymentPayload || null };
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) return error("A agenda ainda não está conectada ao banco.", 503);
  const url = new URL(request.url);
  const code = String(url.searchParams.get("code") || "").trim().toUpperCase();
  const phone = normalizePhone(url.searchParams.get("phone"));
  const date = String(url.searchParams.get("date") || "").trim();
  if (!code && date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return error("Informe uma data válida.");
    const result = await env.DB.prepare("SELECT appointment_time FROM bookings WHERE appointment_date = ?1 AND status <> 'cancelled'").bind(date).all();
    return json({ bookedTimes: (result.results || []).map((row) => row.appointment_time) });
  }
  if (phone.length < 10) return error("Informe o WhatsApp usado no agendamento.");
  if (!code) {
    const result = await env.DB.prepare("SELECT * FROM bookings WHERE phone = ?1 ORDER BY appointment_date DESC, appointment_time DESC, created_at DESC LIMIT 100").bind(phone).all();
    return json({ bookings: (result.results || []).map(publicBooking) });
  }
  const row = await env.DB.prepare("SELECT * FROM bookings WHERE code = ?1 AND phone = ?2 LIMIT 1").bind(code, phone).first();
  if (!row) return error("Não encontramos um agendamento com esses dados.", 404);
  return json({ booking: publicBooking(row) });
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return error("A agenda ainda não está conectada ao banco.", 503);
  const body = await readJson(request);
  if (!body) return error("Dados inválidos.");

  const customerName = String(body.customerName || "").trim().slice(0, 100);
  const phone = normalizePhone(body.phone);
  const petName = String(body.petName || "").trim().slice(0, 80);
  const petType = String(body.petType || "").trim().slice(0, 30);
  const date = String(body.date || "").trim();
  const time = String(body.time || "").trim();
  const quantity = Math.min(20, Math.max(1, Number(body.quantity) || 1));
  const ids = Array.isArray(body.services) ? [...new Set(body.services.map(String))] : [];
  if (!customerName || phone.length < 10 || !petName || !petType || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time) || !ids.length) return error("Preencha nome, WhatsApp, pet, tipo de animal, serviço, data e horário.");

  const services = await configuredServices(env);
  const selected = ids.map((id) => services[id]).filter(Boolean);
  if (selected.length !== ids.length) return error("Um dos serviços selecionados não está disponível.");
  const requestedDate = new Date(`${date}T${time}:00-03:00`);
  if (Number.isNaN(requestedDate.getTime()) || requestedDate.getTime() < Date.now() - 5 * 60 * 1000) return error("Escolha uma data e horário futuros.");
  const conflict = await env.DB.prepare("SELECT code FROM bookings WHERE appointment_date = ?1 AND appointment_time = ?2 AND status <> 'cancelled' LIMIT 1").bind(date, time).first();
  if (conflict) return error("Esse horário acabou de ser reservado. Escolha outro horário.", 409);

  const totalCents = selected.reduce((sum, service) => sum + service.priceCents, 0) * quantity;
  const depositCents = Math.ceil(totalCents * 0.3);
  const code = bookingCode();
  const cancellationToken = randomToken(24);
  const tokenHash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(cancellationToken));
  const tokenHex = [...new Uint8Array(tokenHash)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  const createdAt = now();
  const serviceLabel = selected.map((service) => service.title).join(" + ");
  await env.DB.prepare("INSERT INTO bookings (id, code, customer_name, phone, pet_name, pet_type, services_json, service_label, appointment_date, appointment_time, total_cents, deposit_cents, status, payment_status, cancellation_token_hash, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, 'pending_payment', 'pending', ?13, ?14, ?14)").bind(crypto.randomUUID(), code, customerName, phone, petName, petType, JSON.stringify(ids), serviceLabel, date, time, totalCents, depositCents, tokenHex, createdAt).run();

  const encryptedPix = await privateSetting(env, "pix_config");
  let payment = null;
  if (encryptedPix) {
    try {
      const config = JSON.parse(encryptedPix);
      if (config.key) payment = pixPayload({ key: config.key, amountCents: depositCents, txid: code.replace(/[^A-Z0-9]/g, "").slice(0, 25), receiverName: config.receiverName, city: config.city });
    } catch {
      payment = null;
    }
  }
  return json({ booking: publicBooking({ code, customer_name: customerName, phone, pet_name: petName, pet_type: petType, service_label: serviceLabel, appointment_date: date, appointment_time: time, total_cents: totalCents, deposit_cents: depositCents, status: "pending_payment", payment_status: "pending", created_at: createdAt }), cancellationToken, pixPayload: payment, pixConfigured: Boolean(payment) }, 201);
}

export async function onRequestPatch({ request, env }) {
  if (!env.DB) return error("A agenda ainda não está conectada ao banco.", 503);
  const body = await readJson(request);
  const code = String(body?.code || "").trim().toUpperCase();
  const phone = normalizePhone(body?.phone);
  if (!code || phone.length < 10) return error("Informe o código e o WhatsApp do agendamento.");
  const row = await env.DB.prepare("SELECT * FROM bookings WHERE code = ?1 AND phone = ?2 LIMIT 1").bind(code, phone).first();
  if (!row) return error("Não encontramos um agendamento com esses dados.", 404);
  if (row.status === "cancelled") return json({ booking: safeBooking(row), message: "Esse agendamento já está cancelado." });
  await env.DB.prepare("UPDATE bookings SET status = 'cancelled', cancellation_reason = 'cancelled_by_customer', cancelled_at = ?1, updated_at = ?1 WHERE code = ?2").bind(now(), code).run();
  return json({ booking: { ...safeBooking(row), status: "cancelled", cancelledAt: now() }, message: "Agendamento cancelado. Se houver sinal pago, fale com a Mariana para combinar o estorno." });
}
