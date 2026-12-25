import assert from "node:assert/strict";
import { test, beforeEach } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { onRequestPost as createBooking, onRequestGet as getBooking } from "../functions/api/bookings.js";
import { onRequestGet as getPayment, onRequestPost as startPayment } from "../functions/api/payments.js";
import { onRequestPost as webhook } from "../functions/api/payments/webhook.js";
import { onRequestPost as adminPayments } from "../functions/api/admin/payments.js";
import { createAdminSession } from "../functions/api/_lib.js";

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

let db;
let env;
let fetchCalls;
let fetchHandler;

function freshEnv() {
  db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
  env = { DB: d1Adapter(db), INFINITEPAY_HANDLE: "dinizsitter", PUBLIC_SITE_URL: "https://pet-amor.pages.dev" };
}

const ctx = { waitUntil(promise) { Promise.resolve(promise).catch(() => {}); } };
const tomorrow = () => new Date(Date.now() + 86400000).toISOString().slice(0, 10);
const nextWeekday = () => {
  const date = new Date(Date.now() + 86400000);
  while (date.getDay() === 0 || date.getDay() === 6) date.setDate(date.getDate() + 1);
  return date.toISOString().slice(0, 10);
};

beforeEach(() => {
  fetchCalls = [];
  fetchHandler = () => ({ ok: true, status: 200, text: async () => JSON.stringify({ url: "https://checkout.infinitepay.com.br/link-1" }) });
  globalThis.fetch = async (url, init) => {
    fetchCalls.push({ url, body: init?.body ? JSON.parse(init.body) : null });
    return fetchHandler(url, init);
  };
  freshEnv();
});

async function book(overrides = {}) {
  const body = {
    customerName: "Maria Souza",
    phone: "11988887777",
    petName: "Mel",
    petType: "Cães",
    services: ["viagem"],
    date: tomorrow(),
    times: ["10:00"],
    address: { cep: "06000-000", state: "São Paulo", city: "Osasco", neighborhood: "Centro", street: "Rua A", number: "10", complement: "", reference: "" },
    ...overrides,
  };
  const response = await createBooking({ request: new Request("https://pet-amor.pages.dev/api/bookings", { method: "POST", body: JSON.stringify(body) }), env, ctx });
  return { response, data: await response.json() };
}

test("reserva cria hold, link único na InfinitePay e confirma só após payment_check", async () => {
  const { response, data } = await book();
  assert.equal(response.status, 201);
  assert.equal(data.hold.totalCents, 9900);
  assert.deepEqual(data.hold.pricing, { mode: "avulsa", serviceCentsPerVisit: 4900, travelFeeCentsPerVisit: 5000, visits: 1, totalCents: 9900, travelRoundTrip: true });
  assert.equal(data.hold.provider, "infinitepay");
  const token = data.hold.token;

  const created = await startPayment({ request: new Request("https://pet-amor.pages.dev/api/payments", { method: "POST", body: JSON.stringify({ token, method: "PIX" }) }), env, ctx });
  const payment = await created.json();
  assert.equal(created.status, 201);
  assert.equal(payment.checkoutUrl, "https://checkout.infinitepay.com.br/link-1");
  assert.equal(fetchCalls[0].body.items[0].price, 9900);

  // Reaproveita o mesmo link em vez de criar outro
  const again = await startPayment({ request: new Request("https://pet-amor.pages.dev/api/payments", { method: "POST", body: JSON.stringify({ token, method: "PIX" }) }), env, ctx });
  assert.equal((await again.json()).checkoutUrl, "https://checkout.infinitepay.com.br/link-1");
  assert.equal(db.prepare("SELECT COUNT(*) AS total FROM payment_transactions").get().total, 1);
  assert.equal(fetchCalls.length, 1, "segunda tentativa não chama a API");

  const row = db.prepare("SELECT * FROM payment_transactions").get();
  const orderNsu = row.external_reference;
  assert.match(orderNsu, /^DS-[A-Z0-9]+-PIX-/);

  // Webhook sem pagamento confirmado não confirma a reserva
  fetchHandler = () => ({ ok: true, status: 200, text: async () => JSON.stringify({ success: true, paid: false }) });
  const notifyBody = JSON.stringify({ invoice_slug: "slug-1", order_nsu: orderNsu, transaction_nsu: "nsu-1", amount: 9900 });
  await webhook({ request: new Request("https://pet-amor.pages.dev/api/payments/webhook", { method: "POST", body: notifyBody }), env, ctx });
  assert.equal(db.prepare("SELECT status FROM bookings").get().status, "awaiting_payment");

  // Com paid: true a reserva é confirmada
  fetchHandler = () => ({ ok: true, status: 200, text: async () => JSON.stringify({ success: true, paid: true, amount: 9900, installments: 1, capture_method: "pix" }) });
  const ok = await webhook({ request: new Request("https://pet-amor.pages.dev/api/payments/webhook", { method: "POST", body: notifyBody }), env, ctx });
  assert.equal((await ok.json()).status, "approved");
  const bookingRow = db.prepare("SELECT * FROM bookings").get();
  assert.equal(bookingRow.status, "confirmed");
  assert.equal(bookingRow.payment_status, "paid");
  assert.equal(bookingRow.hold_expires_at, null);
  const txRow = db.prepare("SELECT * FROM payment_transactions").get();
  assert.equal(txRow.status, "approved");
  assert.equal(txRow.capture_method, "PIX");
  assert.equal(txRow.provider_slug, "slug-1");
  assert.equal(txRow.provider_transaction_nsu, "nsu-1");

  const status = await getPayment({ request: new Request(`https://pet-amor.pages.dev/api/payments?token=${token}`), env, ctx });
  const statusData = await status.json();
  assert.equal(statusData.confirmed, true);
  assert.equal(statusData.booking.code, bookingRow.code);
  assert.equal(statusData.transactions[0].status, "approved");

  // Duplicata não confirma duas vezes
  const duplicate = await webhook({ request: new Request("https://pet-amor.pages.dev/api/payments/webhook", { method: "POST", body: notifyBody }), env, ctx });
  assert.equal((await duplicate.json()).duplicate, true);
});

test("avulso cobra locomoção uma vez por cada visita, não por serviço", async () => {
  const date = nextWeekday();
  const twoVisits = await book({ date, times: ["10:00", "14:00"] });
  assert.equal(twoVisits.response.status, 201);
  assert.equal(twoVisits.data.hold.totalCents, 19800);
  assert.equal(twoVisits.data.hold.pricing.serviceCentsPerVisit, 4900);
  assert.equal(twoVisits.data.hold.pricing.travelFeeCentsPerVisit, 5000);
  assert.equal(twoVisits.data.hold.pricing.visits, 2);

  const combined = await book({ date, services: ["viagem", "fluido"], times: ["16:00"] });
  assert.equal(combined.response.status, 201);
  assert.equal(combined.data.hold.totalCents, 15900);
  assert.equal(combined.data.hold.pricing.serviceCentsPerVisit, 10900);
  assert.equal(combined.data.hold.pricing.travelFeeCentsPerVisit, 5000);
});

test("valor divergente no payment_check não confirma e fica em análise", async () => {
  const { data } = await book();
  await startPayment({ request: new Request("https://pet-amor.pages.dev/api/payments", { method: "POST", body: JSON.stringify({ token: data.hold.token, method: "CREDIT_CARD" }) }), env, ctx });
  const orderNsu = db.prepare("SELECT external_reference FROM payment_transactions").get().external_reference;
  fetchHandler = () => ({ ok: true, status: 200, text: async () => JSON.stringify({ success: true, paid: true, amount: 100, installments: 1, capture_method: "credit_card" }) });
  const body = JSON.stringify({ invoice_slug: "slug-2", order_nsu: orderNsu, transaction_nsu: "nsu-2" });
  await webhook({ request: new Request("https://pet-amor.pages.dev/api/payments/webhook", { method: "POST", body }), env, ctx });
  assert.equal(db.prepare("SELECT status FROM payment_transactions").get().status, "review");
  assert.equal(db.prepare("SELECT status FROM bookings").get().status, "awaiting_payment");
});

test("agenda bloqueia horário já pago e reserva sem credenciais continua possível", async () => {
  const { data } = await book();
  await startPayment({ request: new Request("https://pet-amor.pages.dev/api/payments", { method: "POST", body: JSON.stringify({ token: data.hold.token, method: "PIX" }) }), env, ctx });
  const orderNsu = db.prepare("SELECT external_reference FROM payment_transactions").get().external_reference;
  fetchHandler = () => ({ ok: true, status: 200, text: async () => JSON.stringify({ success: true, paid: true, amount: 9900, installments: 1, capture_method: "pix" }) });
  const body = JSON.stringify({ invoice_slug: "slug-3", order_nsu: orderNsu, transaction_nsu: "nsu-3" });
  await webhook({ request: new Request("https://pet-amor.pages.dev/api/payments/webhook", { method: "POST", body }), env, ctx });

  const date = tomorrow();
  const busy = await getBooking({ request: new Request(`https://pet-amor.pages.dev/api/bookings?date=${date}`), env });
  assert.deepEqual((await busy.json()).bookedTimes, ["10:00"]);

  const conflict = await book();
  assert.equal(conflict.response.status, 409);
  assert.equal(conflict.data.code, "slot_conflict");

  // Sem credenciais: a reserva é criada, mas o pagamento online fica indisponível
  env.INFINITEPAY_HANDLE = "";
  const offline = await book({ times: ["14:00"] });
  assert.equal(offline.response.status, 201);
  assert.equal(offline.data.hold.gatewayConfigured, false);
  const blocked = await startPayment({ request: new Request("https://pet-amor.pages.dev/api/payments", { method: "POST", body: JSON.stringify({ token: offline.data.hold.token, method: "PIX" }) }), env, ctx });
  assert.equal(blocked.status, 503);
});

async function adminCall(payload) {
  env.SESSION_SECRET = "segredo-de-teste";
  const cookie = `diniz_admin=${encodeURIComponent(await createAdminSession("segredo-de-teste"))}`;
  const response = await adminPayments({ request: new Request("https://pet-amor.pages.dev/api/admin/payments", { method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify(payload) }), env, ctx });
  return { status: response.status, data: await response.json() };
}

test("pagamento presencial confirma com registro administrativo e reembolso é manual", async () => {
  const { data } = await book();
  const code = db.prepare("SELECT code FROM bookings").get().code;

  const manual = await adminCall({ action: "manual_payment", code, method: "cash", transactionId: "REC-1", note: "Pago em dinheiro" });
  assert.equal(manual.status, 200);
  assert.equal(manual.data.booking.status, "confirmed");
  const tx = db.prepare("SELECT * FROM payment_transactions").get();
  assert.equal(tx.provider, "manual");
  assert.equal(tx.confirmation_mode, "admin");
  assert.equal(tx.status, "approved");
  assert.equal(tx.provider_transaction_nsu, "REC-1");

  const again = await adminCall({ action: "manual_payment", code, method: "cash" });
  assert.equal(again.status, 409, "não registra pagamento duplicado");

  const refund = await adminCall({ action: "refund_request", code });
  assert.equal(refund.status, 200);
  assert.equal(refund.data.status, "manual_required");
  assert.equal(db.prepare("SELECT payment_status FROM bookings").get().payment_status, "refund_pending");

  const done = await adminCall({ action: "refund_complete", code });
  assert.equal(done.status, 200);
  assert.equal(done.data.status, "refunded");
  assert.equal(db.prepare("SELECT payment_status FROM bookings").get().payment_status, "refunded");
  assert.equal(db.prepare("SELECT status FROM payment_transactions").get().status, "refunded");
});

test("InfiniteTap gera deep link e registra venda pendente sem baixa automática", async () => {
  await book();
  const code = db.prepare("SELECT code FROM bookings").get().code;
  const tap = await adminCall({ action: "tap_link", code, method: "credit", installments: 3 });
  assert.equal(tap.status, 200);
  const parsed = new URL(tap.data.deeplink);
  assert.equal(parsed.searchParams.get("amount"), "9900");
  assert.equal(parsed.searchParams.get("installments"), "3");
  assert.equal(parsed.searchParams.get("handle"), "dinizsitter");
  assert.equal(parsed.searchParams.get("order_id"), tap.data.orderId);
  const tx = db.prepare("SELECT * FROM payment_transactions").get();
  assert.equal(tx.provider, "infinitetap");
  assert.equal(tx.status, "pending");
  assert.equal(db.prepare("SELECT payment_status FROM bookings").get().payment_status, "pending");
});
