import {
  HOLD_MINUTES,
  auditLog,
  blocksSlot,
  bookingCode,
  bookingTimes,
  bookingDurationMinutes,
  busyAppointmentsForDateRange,
  busyTimesForDate,
  configuredCommercialPricing,
  configuredServices,
  error,
  ensureBookingExtras,
  expireStaleHolds,
  json,
  normalizePhone,
  sanitizePetProfile,
  normalizeTimes,
  now,
  clientIp,
  conflictingVisitTimes,
  publicBooking,
  publicBookingSummary,
  randomToken,
  rateLimit,
  readJson,
  sha256Hex,
} from "./_lib.js";
import { ensurePaymentSchema, infinitepayConfig } from "./_infinitepay.js";
import { ensureEmailSchema, scheduleEmailEvent } from "./_email.js";
import { requestRefund } from "./_refund.js";
import { availabilityForDate, validateTimes } from "./_availability.js";
import { calculateStandaloneTotalCents } from "../../shared/commercialPricing.js";


export async function onRequestGet({ request, env }) {
  if (!env.DB) return error("A agenda ainda não está conectada ao banco.", 503);
  const url = new URL(request.url);
  const date = String(url.searchParams.get("date") || "").trim();
  const token = String(url.searchParams.get("token") || "").trim();
  const code = String(url.searchParams.get("code") || "").trim().toUpperCase();
  const phone = normalizePhone(url.searchParams.get("phone"));

  await expireStaleHolds(env);

  // Disponibilidade pública: apenas horários ocupados, sem nenhum dado pessoal.
  if (!token && !code && date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return error("Informe uma data válida.");
    const schedule = availabilityForDate(date);
    if (schedule.closed) return json({ ...schedule, bookedTimes: [] });
    const busy = await busyTimesForDate(env, date);
    return json({ ...schedule, bookedTimes: [...busy].sort() });
  }

  // Token individual da reserva: o próprio cliente acompanha o pedido dele.
  if (token) {
    const row = await env.DB.prepare("SELECT * FROM bookings WHERE hold_token_hash = ?1 LIMIT 1").bind(await sha256Hex(token)).first();
    if (!row) return error("Não encontramos este pedido de reserva.", 404);
    const confirmed = row.status === "confirmed" || row.status === "payment_review" || row.status === "cancelled";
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
        pricing: publicBooking(row)?.pricing || null,
      },
    });
  }

  // Código + WhatsApp: prova de posse sem expor a lista de reservas de outras pessoas.
  const limited = await rateLimit(env, `lookup:${clientIp(request)}`, { limit: 10, windowMs: 10 * 60000, blockMs: 5 * 60000 });
  if (!limited.allowed) return json({ error: "Muitas consultas em pouco tempo. Aguarde alguns minutos e tente de novo." }, 429, { "retry-after": String(limited.retryAfter) });
  if (!code || phone.length < 10) return error("Informe o código da reserva e o WhatsApp usado no agendamento.");

  const row = await env.DB.prepare("SELECT * FROM bookings WHERE code = ?1 AND phone = ?2 LIMIT 1").bind(code, phone).first();
  if (!row) {
    await auditLog(env, "booking_lookup_failed", code);
    return error("Não encontramos um agendamento com esses dados.", 404);
  }
  if (row.status === "awaiting_payment") return error("Esta reserva ainda aguarda a confirmação do pagamento.", 409);
  await auditLog(env, "booking_lookup", code);
  // Sem endereço e sem telefone na resposta: só o essencial para acompanhar/cancelar.
  return json({ booking: publicBookingSummary(row) });
}

export async function onRequestPost({ request, env, ctx }) {
  if (!env.DB) return error("A agenda ainda não está conectada ao banco.", 503);
  // Bancos anteriores às migrações 0003/0004/0005 precisam das colunas e tabelas
  // novas antes de qualquer INSERT; a criação é idempotente.
  await ensurePaymentSchema(env);
  await ensureEmailSchema(env);
  await ensureBookingExtras(env);
  const body = await readJson(request);
  if (!body) return error("Dados inválidos.");

  const customerName = String(body.customerName || "").trim().slice(0, 100);
  const phone = normalizePhone(body.phone);
  const email = String(body.email || "").trim().toLowerCase().slice(0, 120);
  const petName = String(body.petName || "").trim().slice(0, 80);
  const petType = String(body.petType || "").trim().slice(0, 30);
  const address = {
    cep: String(body.address?.cep || "").trim(),
    state: String(body.address?.state || "").trim().slice(0, 60),
    city: String(body.address?.city || "").trim().slice(0, 100),
    neighborhood: String(body.address?.neighborhood || "").trim().slice(0, 100),
    street: String(body.address?.street || "").trim().slice(0, 140),
    number: String(body.address?.number || "").trim().slice(0, 20),
    complement: String(body.address?.complement || "").trim().slice(0, 100),
    reference: String(body.address?.reference || "").trim().slice(0, 160),
  };
  const date = String(body.date || "").trim();
  const times = normalizeTimes(body.times ?? body.time);
  const ids = Array.isArray(body.services) ? [...new Set(body.services.map(String))] : [];
  if (!customerName || phone.length < 10 || !petName || !petType || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !times.length || !ids.length) {
    return error("Preencha nome, WhatsApp, pet, tipo de animal, serviço, data e pelo menos um horário.");
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return error("Informe um e-mail válido para receber a confirmação.");
  const petProfile = sanitizePetProfile(body.petProfile);
  if (!/^\d{5}-?\d{3}$/.test(address.cep)) return error("Informe um CEP válido no formato 00000-000.");
  if (!address.state) return error("Informe o estado do local do atendimento.");
  if (!address.city) return error("Informe a cidade do local do atendimento.");
  if (!address.neighborhood) return error("Informe o bairro do local do atendimento.");
  if (!address.street) return error("Informe o nome da rua ou avenida.");
  if (!address.number) return error("Informe o número da residência.");

  const commercialPricing = await configuredCommercialPricing(env);
  const services = await configuredServices(env);
  const selected = ids.map((id) => services[id]).filter(Boolean);
  if (selected.length !== ids.length) return error("Um dos serviços selecionados não está disponível.");

  const firstSlot = new Date(`${date}T${times[0]}:00-03:00`);
  if (Number.isNaN(firstSlot.getTime()) || firstSlot.getTime() < Date.now() - 5 * 60 * 1000) return error("Escolha uma data e horário futuros.");
  if (firstSlot.getTime() > Date.now() + 120 * 86400000) return error("A agenda aceita reservas para até 120 dias à frente.");
  const visitDuration = Math.max(...selected.map((service) => Number(service.duration) || 60));
  const scheduleError = validateTimes(date, times, visitDuration);
  if (scheduleError) return json({ error: scheduleError, code: "outside_hours" }, 400);
  const internalConflicts = conflictingVisitTimes(times, visitDuration);
  if (internalConflicts.length) return json({ error: "Os horários escolhidos se sobrepõem considerando a duração do serviço. Ajuste os horários para continuar.", code: "overlapping_visits", conflicts: internalConflicts }, 400);

  const serviceCentsPerVisit = selected.reduce((sum, service) => sum + service.priceCents, 0);
  const travelFeeCentsPerVisit = commercialPricing.travelFeeCents;
  const perVisitCents = serviceCentsPerVisit + travelFeeCentsPerVisit;
  const totalCents = calculateStandaloneTotalCents(selected, times.length, travelFeeCentsPerVisit);
  const pricing = { mode: "avulsa", serviceCentsPerVisit, travelFeeCentsPerVisit, visits: times.length, totalCents, travelRoundTrip: true };
  const code = bookingCode();
  // Sem credenciais da InfinitePay a reserva continua sendo criada (o horário fica
  // segurado e a Mariana confirma o pagamento manualmente pelo painel), em vez de
  // bloquear todos os agendamentos do site.
  const config = infinitepayConfig(env);

  await expireStaleHolds(env);
  const busyByDate = await busyAppointmentsForDateRange(env, date, date, services);
  const conflicts = conflictingVisitTimes(times, visitDuration, busyByDate.get(date) || []);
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
    `INSERT INTO bookings (id, code, customer_name, phone, pet_name, pet_type, services_json, service_label, appointment_date, appointment_time, appointment_times_json, total_cents, payment_cents, status, payment_status, cancellation_token_hash, hold_token_hash, hold_expires_at, created_at, updated_at, address_cep, address_state, address_city, address_neighborhood, address_street, address_number, address_complement, address_reference, email, pet_profile_json, pricing_json)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, 'awaiting_payment', 'pending', ?14, ?15, ?16, ?17, ?17, ?18, ?19, ?20, ?21, ?22, ?23, ?24, ?25, ?26, ?27, ?28)`,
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
      address.cep.replace(/\D/g, "").replace(/(\d{5})(\d{3})/, "$1-$2"),
      address.state,
      address.city,
      address.neighborhood,
      address.street,
      address.number,
      address.complement || null,
      address.reference || null,
      email || null,
      petProfile ? JSON.stringify(petProfile) : null,
      JSON.stringify(pricing),
    )
    .run();

  // Duas clientes podem tentar o mesmo horário ao mesmo tempo: quem chegou depois
  // perde o horário e a pré-reserva é liberada, sem cobrar nada.
  const rivals = await env.DB.prepare("SELECT code, appointment_times_json, services_json, status, payment_status, hold_expires_at, created_at FROM bookings WHERE appointment_date = ?1 AND code <> ?2").bind(date, code).all();
  const at = Date.now();
  const lost = (rivals.results || []).find((other) => {
    const earlier = String(other.created_at) < createdAt || (String(other.created_at) === createdAt && String(other.code) < code);
    if (!earlier || !blocksSlot(other, at)) return false;
    const busy = bookingTimes(other).map((time) => ({ time, duration: bookingDurationMinutes(other, services) }));
    return conflictingVisitTimes(times, visitDuration, busy).length > 0;
  });
  if (lost) {
    await env.DB.prepare("UPDATE bookings SET status = 'expired', payment_status = 'cancelled', updated_at = ?1 WHERE code = ?2").bind(now(), code).run();
    return json({ error: "Outra cliente confirmou este horário segundos antes. Escolha outro horário, por favor.", code: "slot_conflict", conflicts: times }, 409);
  }

  await scheduleEmailEvent(ctx, env, code, "new_booking");
  await scheduleEmailEvent(ctx, env, code, "payment_pending");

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
        pricing,
        gatewayConfigured: config.configured,
        provider: "infinitepay",
      },
    },
    201,
  );
}

export async function onRequestPatch({ request, env, ctx }) {
  if (!env.DB) return error("A agenda ainda não está conectada ao banco.", 503);
  const body = await readJson(request);
  const token = String(body?.token || "").trim();
  const code = String(body?.code || "").trim().toUpperCase();
  const phone = normalizePhone(body?.phone);

  let row = null;
  if (token) {
    row = await env.DB.prepare("SELECT * FROM bookings WHERE hold_token_hash = ?1 LIMIT 1").bind(await sha256Hex(token)).first();
  } else {
    const limited = await rateLimit(env, `cancel:${clientIp(request)}`, { limit: 10, windowMs: 10 * 60000, blockMs: 5 * 60000 });
    if (!limited.allowed) return json({ error: "Muitas tentativas em pouco tempo. Aguarde alguns minutos." }, 429, { "retry-after": String(limited.retryAfter) });
    if (!code || phone.length < 10) return error("Informe o código da reserva e o WhatsApp usado no agendamento.");
    row = await env.DB.prepare("SELECT * FROM bookings WHERE code = ?1 AND phone = ?2 LIMIT 1").bind(code, phone).first();
  }
  if (!row) return error("Não encontramos um agendamento com esses dados.", 404);
  if (row.status === "cancelled") return json({ booking: publicBooking(row), message: "Esse agendamento já está cancelado." });
  if (row.status === "awaiting_payment") return error("Esta reserva ainda não foi confirmada porque o pagamento não foi aprovado.", 409);
  if (row.status === "expired") return error("Este pedido expirou. Faça um novo agendamento.", 409);

  // Cancelamento de reserva paga: o horário é liberado e o reembolso entra na fila
  // manual da InfinitePay (a API não estorna; o valor é devolvido pelo App/Conta Web).
  const refund = await requestRefund(env, ctx, row.code, "Cancelamento solicitado pelo cliente", "customer");
  const updatedAt = now();
  await env.DB.prepare(
    "UPDATE bookings SET status = 'cancelled', cancellation_reason = 'cancelled_by_customer', cancelled_at = ?1, updated_at = ?1, payment_status = CASE WHEN payment_status = 'paid' THEN 'refund_pending' ELSE payment_status END WHERE code = ?2",
  )
    .bind(updatedAt, row.code)
    .run();
  await auditLog(env, "booking_cancelled_customer", row.code);
  await scheduleEmailEvent(ctx, env, row.code, "booking_cancelled");
  const message = refund.status === "manual_required"
    ? "Agendamento cancelado. O reembolso foi registrado e será devolvido pela Mariana em até 5 dias úteis."
    : refund.message || "Agendamento cancelado.";
  return json({ booking: { ...publicBooking(row), status: "cancelled", cancelledAt: updatedAt, paymentStatus: refund.status === "refunded" ? "refunded" : "refund_pending" }, message });
}
