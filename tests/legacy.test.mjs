import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { onRequestPost as createBooking } from "../functions/api/bookings.js";

// Simula o D1 de produção: criado antes das migrações 0003 (notificações),
// 0004 (reembolso) e 0005 (InfinitePay). A criação de reservas precisa
// continuar funcionando e criar o que falta de forma idempotente.
function d1Adapter(db) {
  return {
    prepare(sql) {
      let args = [];
      const api = {
        bind(...values) { args = values; return api; },
        async first() { return db.prepare(sql).get(...args) ?? null; },
        async all() { return { results: db.prepare(sql).all(...args) }; },
        async run() { db.prepare(sql).run(...args); return { success: true }; },
      };
      return api;
    },
    async batch(statements) {
      const out = [];
      for (const statement of statements) out.push(await statement.run());
      return out;
    },
  };
}

function legacyDb() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
  db.exec("DROP TABLE notification_events; DROP TABLE notification_settings; DROP TABLE email_webhook_events;");
  for (const column of ["provider_slug", "provider_transaction_nsu", "capture_method", "confirmation_mode", "provider_events", "refund_status", "refund_receipt_url", "refund_error", "refund_requested_at", "refunded_at"]) {
    db.exec(`ALTER TABLE payment_transactions DROP COLUMN ${column}`);
  }
  return db;
}

const ctx = { waitUntil(promise) { Promise.resolve(promise).catch(() => {}); } };

const nextBookableDate = () => {
  const date = new Date(Date.now() + 86400000);
  while (date.getDay() === 0) date.setDate(date.getDate() + 1);
  return date.toISOString().slice(0, 10);
};

test("reserva é criada em banco sem as migrações 0003/0004/0005", async () => {
  const db = legacyDb();
  const env = { DB: d1Adapter(db), INFINITEPAY_HANDLE: "dinizsitter" };
  const body = {
    customerName: "Maria Souza",
    phone: "11988887777",
    petName: "Mel",
    petType: "Cães",
    address: { cep: "06010-000", state: "SP", city: "Osasco", neighborhood: "Centro", street: "Rua A", number: "10" },
    date: nextBookableDate(),
    times: ["08:00"],
    services: ["viagem"],
  };
  const request = new Request("https://pet-amor.pages.dev/api/bookings", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const response = await createBooking({ request, env, ctx });
  assert.equal(response.status, 201);
  const payload = await response.json();
  assert.ok(payload.hold?.token);

  const booking = db.prepare("SELECT * FROM bookings LIMIT 1").get();
  assert.equal(booking.status, "awaiting_payment");
  assert.equal(booking.payment_status, "pending");

  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((row) => row.name);
  assert.ok(tables.includes("notification_events"));
  assert.ok(tables.includes("notification_settings"));
  const events = db.prepare("SELECT event_type FROM notification_events ORDER BY event_type").all().map((row) => row.event_type);
  assert.deepEqual(events, ["new_booking", "payment_pending"]);

  const columns = db.prepare("PRAGMA table_info(payment_transactions)").all().map((row) => row.name);
  for (const column of ["provider_slug", "provider_transaction_nsu", "capture_method", "confirmation_mode", "provider_events", "refund_status", "refunded_at"]) {
    assert.ok(columns.includes(column), `coluna ${column} ausente`);
  }
});
