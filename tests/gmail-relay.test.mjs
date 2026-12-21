import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { processEmailEvent, retryPendingEmails } from "../functions/api/_email.js";
import { GMAIL_RECIPIENT, saveGmailRelayConfig, validateGmailRelaySettings } from "../functions/api/_gmail.js";
import { createAdminSession } from "../functions/api/_lib.js";
import { onRequestGet as getAdminEmail, onRequestPut as putAdminEmail, onRequestPost as postAdminEmail } from "../functions/api/admin/email.js";

const DEPLOYMENT_URL = "https://script.google.com/macros/s/AKfycbx0123456789abcdefghijklmnopqrstuv/exec";
const RELAY_SECRET = "a".repeat(64);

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
  return { DB: d1Adapter(db), db, DATA_ENCRYPTION_KEY: "local-test-encryption-key", SESSION_SECRET: "test-admin-session-secret", RESEND_API_KEY: "resend-test-key", EMAIL_FROM: "Diniz Sitter <onboarding@resend.dev>", EMAIL_TO: "other@example.com" };
}

async function addBookingAndEvent(env, { code = "DS-GMAIL01", event = "payment_pending", paymentStatus = "pending" } = {}) {
  const createdAt = new Date().toISOString();
  env.db.prepare(
    `INSERT INTO bookings (id, code, customer_name, phone, pet_name, pet_type, services_json, service_label, appointment_date, appointment_time, appointment_times_json, total_cents, payment_cents, status, payment_status, cancellation_token_hash, created_at, updated_at)
     VALUES (?, ?, 'Ana Teste', '11999998888', 'Luna', 'Cães', '["viagem"]', 'Visita domiciliar', '2027-03-10', '10:00', '["10:00"]', 4900, 4900, 'awaiting_payment', ?, 'hash', ?, ?)`
  ).run(`${code}-id`, code, paymentStatus, createdAt, createdAt);
  env.db.prepare(
    "INSERT INTO notification_events (id, booking_code, event_type, channel, status, attempts, created_at, updated_at) VALUES (?, ?, ?, 'email', 'pending', 0, ?, ?)"
  ).run(`evt_${code.toLowerCase()}`, code, event, createdAt, createdAt);
  return `evt_${code.toLowerCase()}`;
}

function mockFetch(handler) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    return handler(String(url), init);
  };
  return { calls, restore: () => { globalThis.fetch = original; } };
}

function okJson(value) {
  return { ok: true, status: 200, text: async () => JSON.stringify(value) };
}

test("aceita somente URL de Web App do Apps Script e chave com comprimento seguro", () => {
  assert.equal(validateGmailRelaySettings(DEPLOYMENT_URL, RELAY_SECRET), true);
  assert.equal(validateGmailRelaySettings("https://example.com/relay", RELAY_SECRET), false);
  assert.equal(validateGmailRelaySettings("http://script.google.com/macros/s/AKfycbx0123456789abcdefghijklmnopqrstuv/exec", RELAY_SECRET), false);
  assert.equal(validateGmailRelaySettings(DEPLOYMENT_URL, "curta"), false);
});

test("endpoints de configuração Gmail exigem sessão administrativa e não devolvem a chave", async () => {
  const env = freshEnv();
  const body = JSON.stringify({ event: "gmail_relay", url: DEPLOYMENT_URL, secret: RELAY_SECRET });
  const unauthenticatedPut = await putAdminEmail({ request: new Request("https://site/api/admin/email", { method: "PUT", headers: { "content-type": "application/json" }, body }), env });
  const unauthenticatedTest = await postAdminEmail({ request: new Request("https://site/api/admin/email", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "gmail_test" }) }), env });
  assert.equal(unauthenticatedPut.status, 401);
  assert.equal(unauthenticatedTest.status, 401);

  const session = await createAdminSession(env.SESSION_SECRET);
  const put = await putAdminEmail({ request: new Request("https://site/api/admin/email", { method: "PUT", headers: { "content-type": "application/json", cookie: `diniz_admin=${session}` }, body }), env });
  assert.equal(put.status, 200);
  const get = await getAdminEmail({ request: new Request("https://site/api/admin/email", { headers: { cookie: `diniz_admin=${session}` } }), env, ctx: {} });
  const responseText = await get.text();
  assert.equal(get.status, 200);
  assert.equal(responseText.includes(RELAY_SECRET), false);
  assert.equal(responseText.includes(DEPLOYMENT_URL), false);
  assert.equal(JSON.parse(responseText).config.gmailRelayConfigured, true);
  env.db.close();
});

test("configuração Gmail é cifrada no D1 e o alerta usa HMAC e destinatário fixo", async () => {
  const env = freshEnv();
  await saveGmailRelayConfig(env, DEPLOYMENT_URL, RELAY_SECRET);
  const stored = env.db.prepare("SELECT encrypted_value FROM private_settings WHERE key = 'gmail_relay_config' LIMIT 1").get().encrypted_value;
  assert.equal(stored.includes(RELAY_SECRET), false);
  // Mesmo que a preferência antiga tenha outro endereço, a ponte administrativa é restrita ao Gmail informado.
  const code = "DS-GMAIL01";
  const eventId = await addBookingAndEvent(env, { code, event: "payment_pending", paymentStatus: "pending" });
  const sent = mockFetch(async (url, init) => {
    assert.equal(url, DEPLOYMENT_URL);
    const envelope = JSON.parse(init.body);
    const expected = createHmac("sha256", RELAY_SECRET).update(envelope.payload).digest("base64url");
    assert.equal(envelope.signature, expected);
    const payload = JSON.parse(envelope.payload);
    assert.equal(payload.eventType, "payment_pending");
    assert.equal(payload.recipient, GMAIL_RECIPIENT);
    assert.match(payload.subject, /PAGAMENTO PENDENTE/);
    assert.match(payload.html, /Luna/);
    return okJson({ ok: true, id: payload.id });
  });
  try {
    await processEmailEvent(env, eventId);
    assert.equal(sent.calls.length, 1);
    const row = env.db.prepare("SELECT status, recipient, attempts, provider_message_id FROM notification_events WHERE id = ? LIMIT 1").get(eventId);
    assert.equal(row.status, "accepted");
    assert.equal(row.recipient, GMAIL_RECIPIENT);
    assert.equal(row.attempts, 1);
    assert.ok(row.provider_message_id);
  } finally {
    sent.restore();
    env.db.close();
  }
});

test("pagamento confirmado é encaminhado como autorização ao Gmail após status pago", async () => {
  const env = freshEnv();
  await saveGmailRelayConfig(env, DEPLOYMENT_URL, RELAY_SECRET);
  const eventId = await addBookingAndEvent(env, { code: "DS-GMAIL02", event: "payment_confirmed", paymentStatus: "paid" });
  const sent = mockFetch(async (_url, init) => {
    const payload = JSON.parse(JSON.parse(init.body).payload);
    assert.equal(payload.eventType, "payment_confirmed");
    assert.match(payload.subject, /PAGAMENTO CONFIRMADO/);
    return okJson({ ok: true, id: payload.id });
  });
  try {
    await processEmailEvent(env, eventId);
    assert.equal(sent.calls.length, 1);
    assert.equal(env.db.prepare("SELECT status FROM notification_events WHERE id = ? LIMIT 1").get(eventId).status, "accepted");
  } finally {
    sent.restore();
    env.db.close();
  }
});

test("solicitação de reembolso gera aviso de estorno pendente, distinto de pagamento pendente", async () => {
  const env = freshEnv();
  await saveGmailRelayConfig(env, DEPLOYMENT_URL, RELAY_SECRET);
  const eventId = await addBookingAndEvent(env, { code: "DS-GMAIL04", event: "refund_requested", paymentStatus: "refund_pending" });
  const sent = mockFetch(async (_url, init) => {
    const payload = JSON.parse(JSON.parse(init.body).payload);
    assert.equal(payload.eventType, "refund_requested");
    assert.match(payload.subject, /REEMBOLSO SOLICITADO/);
    assert.match(payload.html, /Estorno solicitado/);
    assert.match(payload.html, /Concluir reembolso/);
    return okJson({ ok: true, id: payload.id });
  });
  try {
    await processEmailEvent(env, eventId);
    assert.equal(sent.calls.length, 1);
    assert.equal(env.db.prepare("SELECT status FROM notification_events WHERE id = ? LIMIT 1").get(eventId).status, "accepted");
  } finally {
    sent.restore();
    env.db.close();
  }
});

test("falha do Apps Script é registrada e não cai silenciosamente no Resend", async () => {
  const env = freshEnv();
  await saveGmailRelayConfig(env, DEPLOYMENT_URL, RELAY_SECRET);
  const eventId = await addBookingAndEvent(env, { code: "DS-GMAIL03", event: "new_booking", paymentStatus: "pending" });
  const calls = mockFetch(async () => okJson({ ok: false, error: "daily_quota" }));
  try {
    await processEmailEvent(env, eventId);
    assert.equal(calls.calls.length, 1);
    assert.equal(calls.calls[0].url, DEPLOYMENT_URL);
    const row = env.db.prepare("SELECT status, attempts, last_error FROM notification_events WHERE id = ? LIMIT 1").get(eventId);
    assert.equal(row.status, "failed");
    assert.equal(row.attempts, 1);
    assert.match(row.last_error, /daily_quota/);
  } finally {
    calls.restore();
    env.db.close();
  }
});

test("recupera evento sending antigo, mas deixa tentativa recente intocada", async () => {
  const env = freshEnv();
  await saveGmailRelayConfig(env, DEPLOYMENT_URL, RELAY_SECRET);
  const staleId = await addBookingAndEvent(env, { code: "DS-GMAIL05", event: "payment_pending", paymentStatus: "pending" });
  const activeId = await addBookingAndEvent(env, { code: "DS-GMAIL06", event: "payment_pending", paymentStatus: "pending" });
  const old = new Date(Date.now() - 20 * 60 * 1000).toISOString();
  const recent = new Date().toISOString();
  env.db.prepare("UPDATE notification_events SET status = 'sending', attempts = 1, last_attempt_at = ?, updated_at = ? WHERE id = ?").run(old, old, staleId);
  env.db.prepare("UPDATE notification_events SET status = 'sending', attempts = 1, last_attempt_at = ?, updated_at = ? WHERE id = ?").run(recent, recent, activeId);
  const calls = mockFetch(async (_url, init) => {
    const payload = JSON.parse(JSON.parse(init.body).payload);
    return okJson({ ok: true, id: payload.id });
  });
  try {
    assert.equal(await retryPendingEmails(env, 5), 1);
    assert.equal(calls.calls.length, 1);
    assert.equal(env.db.prepare("SELECT status, attempts FROM notification_events WHERE id = ? LIMIT 1").get(staleId).status, "accepted");
    const active = env.db.prepare("SELECT status, attempts FROM notification_events WHERE id = ? LIMIT 1").get(activeId);
    assert.equal(active.status, "sending");
    assert.equal(active.attempts, 1);
  } finally {
    calls.restore();
    env.db.close();
  }
});

test("claim atômico impede dois workers de enviar simultaneamente o mesmo evento", async () => {
  const env = freshEnv();
  await saveGmailRelayConfig(env, DEPLOYMENT_URL, RELAY_SECRET);
  const eventId = await addBookingAndEvent(env, { code: "DS-GMAIL07", event: "payment_pending", paymentStatus: "pending" });
  let notifyStarted;
  let releaseFetch;
  const started = new Promise(resolve => { notifyStarted = resolve; });
  const pendingResponse = new Promise(resolve => { releaseFetch = resolve; });
  const calls = mockFetch(async () => {
    notifyStarted();
    return pendingResponse;
  });
  try {
    const first = processEmailEvent(env, eventId);
    await started;
    await processEmailEvent(env, eventId);
    assert.equal(calls.calls.length, 1);
    releaseFetch(okJson({ ok: true, id: eventId }));
    await first;
    const row = env.db.prepare("SELECT status, attempts FROM notification_events WHERE id = ? LIMIT 1").get(eventId);
    assert.equal(row.status, "accepted");
    assert.equal(row.attempts, 1);
  } finally {
    calls.restore();
    env.db.close();
  }
});

test("retry manual autenticado reinicia tentativas esgotadas sem perder o ID idempotente", async () => {
  const env = freshEnv();
  await saveGmailRelayConfig(env, DEPLOYMENT_URL, RELAY_SECRET);
  const eventId = await addBookingAndEvent(env, { code: "DS-GMAIL08", event: "payment_pending", paymentStatus: "pending" });
  env.db.prepare("UPDATE notification_events SET status = 'failed', attempts = 5, last_error = 'timeout' WHERE id = ?").run(eventId);
  const session = await createAdminSession(env.SESSION_SECRET);
  const calls = mockFetch(async (_url, init) => {
    const payload = JSON.parse(JSON.parse(init.body).payload);
    return okJson({ ok: true, id: payload.id });
  });
  try {
    const response = await postAdminEmail({
      request: new Request("https://site/api/admin/email", { method: "POST", headers: { "content-type": "application/json", cookie: `diniz_admin=${session}` }, body: JSON.stringify({ action: "retry", id: eventId }) }),
      env,
    });
    assert.equal(response.status, 200);
    const row = env.db.prepare("SELECT status, attempts FROM notification_events WHERE id = ? LIMIT 1").get(eventId);
    assert.equal(row.status, "accepted");
    assert.equal(row.attempts, 1);
    assert.equal(calls.calls.length, 1);
  } finally {
    calls.restore();
    env.db.close();
  }
});

test("retry manual não informa sucesso quando notificações estão desativadas", async () => {
  const env = freshEnv();
  await saveGmailRelayConfig(env, DEPLOYMENT_URL, RELAY_SECRET);
  const eventId = await addBookingAndEvent(env, { code: "DS-GMAIL09", event: "payment_pending", paymentStatus: "pending" });
  env.db.prepare("UPDATE notification_events SET status = 'failed', attempts = 1 WHERE id = ?").run(eventId);
  env.db.prepare("INSERT INTO notification_settings (key, value, updated_at) VALUES ('email_enabled', 'false', ?)").run(new Date().toISOString());
  const session = await createAdminSession(env.SESSION_SECRET);
  const calls = mockFetch(async () => okJson({ ok: true, id: eventId }));
  try {
    const response = await postAdminEmail({
      request: new Request("https://site/api/admin/email", { method: "POST", headers: { "content-type": "application/json", cookie: `diniz_admin=${session}` }, body: JSON.stringify({ action: "retry", id: eventId }) }),
      env,
    });
    assert.equal(response.status, 409);
    assert.match((await response.json()).error, /não foi iniciado/i);
    assert.equal(calls.calls.length, 0);
    assert.equal(env.db.prepare("SELECT status FROM notification_events WHERE id = ? LIMIT 1").get(eventId).status, "pending");
  } finally {
    calls.restore();
    env.db.close();
  }
});
