import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { processEmailEvent, queueRefundReminders } from "../functions/api/_email.js";

/** Adaptador mínimo D1 -> node:sqlite, igual ao usado nos testes de fluxo. */
function d1Adapter(db) {
  const statement = (sql) => {
    let params = [];
    const api = {
      bind(...values) { params = values; return api; },
      async first() { return db.prepare(sql).get(...params) ?? null; },
      async all() { return { results: db.prepare(sql).all(...params) }; },
      async run() { return { meta: { changes: Number(db.prepare(sql).run(...params).changes || 0) } }; },
    };
    return api;
  };
  return {
    prepare: statement,
    async batch(statements) { const out = []; for (const item of statements) out.push(await item.run()); return out; },
  };
}

function freshEnv() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
  return { DB: d1Adapter(db), db, RESEND_API_KEY: "re_teste", EMAIL_FROM: "Diniz Sitter <onboarding@resend.dev>", EMAIL_TO: "dinizsitter@gmail.com" };
}

function addRefund(env, code, hoursAgo, totalCents = 4900) {
  const createdAt = new Date(Date.now() - hoursAgo * 3600000).toISOString();
  env.db.prepare(
    `INSERT INTO bookings (id, code, customer_name, phone, pet_name, pet_type, services_json, service_label, appointment_date, appointment_time, appointment_times_json, total_cents, payment_cents, status, payment_status, cancellation_token_hash, created_at, updated_at)
     VALUES (?, ?, 'Ana Teste', '11999998888', 'Luna', 'Cães', '["viagem"]', 'Visita domiciliar', '2027-03-10', '10:00', '["10:00"]', ?, ?, 'confirmed', 'refund_pending', 'hash', ?, ?)`,
  ).run(`${code}-id`, code, totalCents, totalCents, createdAt, createdAt);
  env.db.prepare(
    `INSERT INTO payment_transactions (id, booking_code, provider, method, amount_cents, status, external_reference, refund_status, refund_requested_at, created_at, updated_at)
     VALUES (?, ?, 'infinitepay', 'PIX', ?, 'refund_pending', ?, 'refund_pending', ?, ?, ?)`,
  ).run(`${code}-tx`, code, totalCents, `${code}-ref`, createdAt, createdAt, createdAt);
}

function mockResend() {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), body: init.body ? JSON.parse(init.body) : null });
    return { ok: true, status: 200, text: async () => JSON.stringify({ id: `email_${calls.length}` }) };
  };
  return { calls, restore: () => { globalThis.fetch = original; } };
}

test("envia lembrete de 24h para a dona da conta uma única vez", async () => {
  const env = freshEnv();
  addRefund(env, "DS-AAA111", 25);
  const resend = mockResend();
  try {
    assert.equal(await queueRefundReminders(env, undefined), 1);
    assert.equal(resend.calls.length, 1);
    const sent = resend.calls[0];
    assert.deepEqual(sent.body.to, ["dinizsitter@gmail.com"]);
    assert.match(sent.body.subject, /REEMBOLSO PENDENTE há 24 horas/);
    assert.match(sent.body.subject, /DS-AAA111/);
    assert.match(sent.body.html, /Concluir reembolso/);
    const event = env.db.prepare("SELECT event_type, recipient, status FROM notification_events WHERE booking_code = 'DS-AAA111'").get();
    assert.equal(event.event_type, "refund_reminder_24h");
    assert.equal(event.recipient, "dinizsitter@gmail.com");
    assert.equal(event.status, "accepted");
    // Rodar de novo não duplica o aviso
    assert.equal(await queueRefundReminders(env, undefined), 0);
    assert.equal(resend.calls.length, 1);
  } finally {
    resend.restore();
  }
});

test("reembolso com 80h recebe lembretes de 24h e 72h; recente não recebe nada", async () => {
  const env = freshEnv();
  addRefund(env, "DS-BBB222", 80);
  addRefund(env, "DS-CCC333", 2);
  const resend = mockResend();
  try {
    assert.equal(await queueRefundReminders(env, undefined), 2);
    const tipos = env.db.prepare("SELECT event_type FROM notification_events WHERE booking_code = 'DS-BBB222' ORDER BY event_type").all().map((row) => row.event_type);
    assert.deepEqual(tipos, ["refund_reminder_24h", "refund_reminder_72h"]);
    const recente = env.db.prepare("SELECT COUNT(*) AS total FROM notification_events WHERE booking_code = 'DS-CCC333'").get();
    assert.equal(recente.total, 0);
  } finally {
    resend.restore();
  }
});

test("reembolso concluído antes do prazo não gera lembrete", async () => {
  const env = freshEnv();
  addRefund(env, "DS-DDD444", 30);
  env.db.prepare("UPDATE payment_transactions SET refund_status = 'refunded' WHERE booking_code = 'DS-DDD444'").run();
  const resend = mockResend();
  try {
    assert.equal(await queueRefundReminders(env, undefined), 0);
    assert.equal(resend.calls.length, 0);
  } finally {
    resend.restore();
  }
});

test("lembrete enfileirado não é enviado se o estorno foi concluído antes do processamento", async () => {
  const env = freshEnv();
  addRefund(env, "DS-EEE555", 30);
  env.db.prepare("UPDATE payment_transactions SET refund_status = 'refunded', status = 'refunded' WHERE booking_code = 'DS-EEE555'").run();
  env.db.prepare("UPDATE bookings SET payment_status = 'refunded' WHERE code = 'DS-EEE555'").run();
  const eventId = "evt_refund_stale_123";
  const createdAt = new Date().toISOString();
  env.db.prepare("INSERT INTO notification_events (id, booking_code, event_type, channel, status, created_at, updated_at) VALUES (?, 'DS-EEE555', 'refund_reminder_24h', 'email', 'pending', ?, ?)").run(eventId, createdAt, createdAt);
  const sendingId = "evt_refund_stale_sending_123";
  const oldAttempt = new Date(Date.now() - 20 * 60 * 1000).toISOString();
  env.db.prepare("INSERT INTO notification_events (id, booking_code, event_type, channel, status, attempts, last_attempt_at, created_at, updated_at) VALUES (?, 'DS-EEE555', 'refund_reminder_72h', 'email', 'sending', 1, ?, ?, ?)").run(sendingId, oldAttempt, oldAttempt, oldAttempt);
  const resend = mockResend();
  try {
    await processEmailEvent(env, eventId);
    await processEmailEvent(env, sendingId);
    assert.equal(resend.calls.length, 0);
    const event = env.db.prepare("SELECT status, attempts, last_error FROM notification_events WHERE id = ? LIMIT 1").get(eventId);
    assert.equal(event.status, "skipped");
    assert.equal(event.attempts, 0);
    assert.match(event.last_error, /Estorno concluído/);
    const sending = env.db.prepare("SELECT status, attempts FROM notification_events WHERE id = ? LIMIT 1").get(sendingId);
    assert.equal(sending.status, "skipped");
    assert.equal(sending.attempts, 0);
  } finally {
    resend.restore();
    env.db.close();
  }
});
