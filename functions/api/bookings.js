import {
  HOLD_MINUTES,
  asaasConfig,
  bookingCode,
  busyTimesForDate,
  configuredServices,
  error,
  expireStaleHolds,
  json,
  normalizePhone,
  normalizeTimes,
  now,
  pixPayload,
  privateSetting,
  publicBooking,
  randomToken,
  readJson,
  sha256Hex,
} from "./_lib.js";

const VISIBLE_STATUSES = ["confirmed", "payment_review", "cancelled", "refund_pending"];

async function manualPixFor(env, code, amountCents) {
  const raw = await privateSetting(env, "pix_config");
  if (!raw) return null;
  try {
    const config = JSON.parse(raw);
    if (!config.key || !config.confirmedAt) return null;
    return pixPayload({ key: config.key, amountCents, txid: code.replace(/[^A-Z0-9]/g, "").slice(0, 25), receiverName: config.receiverName, city: config.city });
  } catch {
    return null;
  }
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) return error("A agenda ainda não está conectada ao banco.", 503);
  const url = new URL(request.url);
  const date = String(url.searchParams.get("date") || "").trim();
  const token = String(url.searchParams.get("token") || "").trim();
  const code = String(url.searchParams.get("code") || "").trim().toUpperCase();
  const phone = normalizePhone(url.searchParams.get("phone"));

  await expireStaleHolds(env);

  if (!token && !code && date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return error("Informe uma data válida.");
    const busy = await busyTimesForDate(env, date);
    return json({ bookedTimes: [...busy].sort() });
  }

  if (token) {
    const row = await env.DB.prepare("SELECT * FROM bookings WHERE hold_token_hash = ?1 LIMIT 1").bind(await sha256Hex(token)).first();
    if (!row) return error("Não encontramos este pedido de reserva.", 404);
    const confirmed = row.status === "confirmed" || row.status === "payment_review";
    return json({
      status: row.status,
      paymentStatus: row.payment_status,
      expiresAt: row.hold_expires_at || null,
      confirmed,
      booking: confirmed ? publicBooking(row) : null,
      summary: {
        serviceLabel: row.service_label,
        appointmentDate: row.appointment_date,
        appointmentTimes: publicBooking(row)?.appointmentTimes || [],
        totalCents: row.total_cents,
      },
    });
  }

  if (phone.length < 10) return error("Informe o WhatsApp usado no agendamento.");

  if (!code) {
    const result = await env.DB.prepare(
      `SELECT * FROM bookings WHERE phone = ?1 AND status IN (${VISIBLE_STATUSES.map((_, index) => `?${index + 2}`).join(", ")}) ORDER BY appointment_date DESC, appointment_time DESC, created_at DESC LIMIT 100`,
    )
      .bind(phone, ...VISIBLE_STATUSES)
      .all();
    return json({ bookings: (result.results || []).map(publicBooking) });
  }

  const row = await env.DB.prepare("SELECT * FROM bookings WHERE code = ?1 AND phone = ?2 LIMIT 1").bind(code, phone).first();
  if (!row) return error("Não encontramos um agendamento com esses dados.", 404);
  if (row.status === "awaiting_payment") return error("Esta reserva ainda aguarda a confirmação do pagamento.", 409);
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
  const times = normalizeTimes(body.times ?? body.time);
  const ids = Array.isArray(body.services) ? [...new Set(body.services.map(String))] : [];
  if (!customerName || phone.length < 10 || !petName || !petType || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !times.length || !ids.length) {
    return error("Preencha nome, WhatsApp, pet, tipo de animal, serviço, data e pelo menos um horário.");
  }

  const services = await configuredServices(env);
  const selected = ids.map((id) => services[id]).filter(Boolean);
  if (selected.length !== ids.length) return error("Um dos serviços selecionados não está disponível.");

  const firstSlot = new Date(`${date}T${times[0]}:00-03:00`);
  if (Number.isNaN(firstSlot.getTime()) || firstSlot.getTime() < Date.now() - 5 * 60 * 1000) return error("Escolha uma data e horário futuros.");

  const perVisitCents = selected.reduce((sum, service) => sum + service.priceCents, 0);
  const totalCents = perVisitCents * times.length;
  const code = bookingCode();
  const config = asaasConfig(env);
  const directPix = await manualPixFor(env, code, totalCents);
  const pixConfigured = Boolean(directPix);
  if (!config.configured && !pixConfigured) {
    return json(
      {
        error: "O pagamento online está temporariamente indisponível. Fale com a Mariana pelo WhatsApp para reservar.",
        code: "payment_unavailable",
        whatsapp: "https://wa.me/5511933753207",
      },
      503,
    );
  }

  await expireStaleHolds(env);
  const busy = await busyTimesForDate(env, date);
  const conflicts = times.filter((time) => busy.has(time));
  if (conflicts.length) {
    return json({ error: `O horário ${conflicts.join(", ")} já está reservado. Escolha outro horário.`, code: "slot_conflict", conflicts }, 409);
  }

  const holdToken = randomToken(24);
  const holdHash = await sha256Hex(holdToken);
  const cancellationHash = await sha256Hex(randomToken(24));
  const createdAt = now();
  const expiresAt = new Date(Date.now() + HOLD_MINUTES * 60 * 1000).toISOString();
  const serviceLabel = selected.map((service) => service.title).join(" + ");

  await env.DB.prepare(
    `INSERT INTO bookings (id, code, customer_name, phone, pet_name, pet_type, services_json, service_label, appointment_date, appointment_time, appointment_times_json, total_cents, payment_cents, status, payment_status, cancellation_token_hash, hold_token_hash, hold_expires_at, created_at, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, 'awaiting_payment', 'pending', ?14, ?15, ?16, ?17, ?17)`,
  )
    .bind(
      crypto.randomUUID(),
      code,
      customerName,
      phone,
      petName,
      petType,
      JSON.stringify(ids),
      serviceLabel,
      date,
      times[0],
      JSON.stringify(times),
      totalCents,
      totalCents,
      cancellationHash,
      holdHash,
      expiresAt,
      createdAt,
    )
    .run();

  return json(
    {
      hold: {
        token: holdToken,
        expiresAt,
        holdMinutes: HOLD_MINUTES,
        serviceLabel,
        date,
        times,
        totalCents,
        gatewayConfigured: config.configured,
        pixConfigured: Boolean(directPix),
        environment: config.environment,
      },
      manualPix: directPix,
    },
    201,
  );
}

export async function onRequestPatch({ request, env }) {
  if (!env.DB) return error("A agenda ainda não está conectada ao banco.", 503);
  const body = await readJson(request);
  const code = String(body?.code || "").trim().toUpperCase();
  const phone = normalizePhone(body?.phone);
  if (!code || phone.length < 10) return error("Informe o código e o WhatsApp do agendamento.");
  const row = await env.DB.prepare("SELECT * FROM bookings WHERE code = ?1 AND phone = ?2 LIMIT 1").bind(code, phone).first();
  if (!row) return error("Não encontramos um agendamento com esses dados.", 404);
  if (row.status === "cancelled") return json({ booking: publicBooking(row), message: "Esse agendamento já está cancelado." });
  if (row.status === "awaiting_payment") return error("Esta reserva ainda não foi confirmada porque o pagamento não foi aprovado.", 409);
  const updatedAt = now();
  await env.DB.prepare("UPDATE bookings SET status = 'cancelled', cancellation_reason = 'cancelled_by_customer', cancelled_at = ?1, updated_at = ?1 WHERE code = ?2").bind(updatedAt, code).run();
  return json({ booking: { ...publicBooking(row), status: "cancelled", cancelledAt: updatedAt }, message: "Agendamento cancelado. Se o pagamento já foi feito, fale com a Mariana para combinar o estorno." });
}
