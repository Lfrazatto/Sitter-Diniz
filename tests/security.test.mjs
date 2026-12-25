import assert from "node:assert/strict";
import { test, beforeEach } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { onRequestPost as createBooking, onRequestGet as getBooking, onRequestPatch as patchBooking } from "../functions/api/bookings.js";
import { onRequestPost as login } from "../functions/api/admin/login.js";
import { onRequest as apiNotFound } from "../functions/api/[[path]].js";
import { onRequestPost as startPayment } from "../functions/api/payments.js";
import { checkPayment } from "../functions/api/_infinitepay.js";
import { onRequestPatch as adminBookings } from "../functions/api/admin/bookings.js";
import { createAdminSession } from "../functions/api/_lib.js";
import { scheduleEmailEvent } from "../functions/api/_email.js";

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
const ctx = { waitUntil(promise) { Promise.resolve(promise).catch(() => {}); } };
const tomorrow = () => {
  const date = new Date(Date.now() + 86400000);
  while (date.getDay() === 0) date.setDate(date.getDate() + 1); // agenda não abre aos domingos
  return date.toISOString().slice(0, 10);
};
const nextWeekday = () => {
  const date = new Date(Date.now() + 86400000);
  while (date.getDay() === 0 || date.getDay() === 6) date.setDate(date.getDate() + 1);
  return date.toISOString().slice(0, 10);
};

beforeEach(() => {
  db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
  env = { DB: d1Adapter(db), INFINITEPAY_HANDLE: "dinizsitter", PUBLIC_SITE_URL: "https://pet-amor.pages.dev", ADMIN_PASSWORD: "senha-forte", SESSION_SECRET: "segredo" };
  globalThis.fetch = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ url: "https://checkout.infinitepay.com.br/x" }) });
});

const bookingBody = (overrides = {}) => ({
  customerName: "Ana Lima",
  phone: "11977776666",
  petName: "Bidu",
  petType: "Cães",
  address: { cep: "06010-000", state: "SP", city: "Osasco", neighborhood: "Centro", street: "Rua A", number: "10" },
  date: tomorrow(),
  times: ["09:00"],
  services: ["viagem"],
  ...overrides,
});

async function book(overrides) {
  const request = new Request("https://site/api/bookings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(bookingBody(overrides)) });
  const response = await createBooking({ request, env, ctx });
  return { response, data: await response.json() };
}

function confirm() {
  db.prepare("UPDATE bookings SET status = 'confirmed', payment_status = 'paid', hold_expires_at = NULL").run();
}

function get(url) {
  return getBooking({ request: new Request(`https://site${url}`, { headers: { "cf-connecting-ip": "203.0.113.10" } }), env });
}

function loginRequest(password, ip = "203.0.113.20") {
  return login({ request: new Request("https://site/api/admin/login", { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": ip }, body: JSON.stringify({ password }) }), env });
}

test("login bloqueia depois de 5 tentativas e registra auditoria", async () => {
  for (let index = 0; index < 5; index += 1) {
    const response = await loginRequest("errada");
    assert.equal(response.status, 401);
    assert.equal((await response.json()).error, "Não foi possível entrar. Confira a senha e tente novamente.");
  }
  const blocked = await loginRequest("senha-forte");
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get("retry-after")) > 0);
  const audit = db.prepare("SELECT action FROM admin_audit").all().map((row) => row.action);
  assert.ok(audit.filter((action) => action === "login_failed").length >= 5);
  assert.ok(audit.includes("login_blocked"));
});

test("login correto cria cookie HttpOnly e libera a sessão", async () => {
  const response = await loginRequest("senha-forte");
  assert.equal(response.status, 200);
  const cookie = response.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Lax/);
});

test("consulta por telefone sozinho é recusada e não lista reservas", async () => {
  await book();
  const response = await get("/api/bookings?phone=11977776666");
  assert.equal(response.status, 400);
  const payload = await response.json();
  assert.equal(payload.bookings, undefined);
});

test("código + WhatsApp devolve a reserva sem endereço", async () => {
  const { data } = await book();
  confirm();
  const code = db.prepare("SELECT code FROM bookings LIMIT 1").get().code;
  const response = await get(`/api/bookings?code=${code}&phone=11977776666`);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.booking.code, code);
  assert.equal(payload.booking.address, null);
  assert.equal(payload.booking.phone, undefined);
  assert.ok(data.hold.token);
});

test("código errado responde 404 genérico", async () => {
  await book();
  const response = await get("/api/bookings?code=DS-XXXX&phone=11977776666");
  assert.equal(response.status, 404);
  assert.equal((await response.json()).error, "Não encontramos um agendamento com esses dados.");
});

test("token individual cancela a reserva e libera o horário", async () => {
  const { data } = await book();
  confirm();
  const patch = await patchBooking({ request: new Request("https://site/api/bookings", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: data.hold.token }) }), env, ctx });
  assert.equal(patch.status, 200);
  const payload = await patch.json();
  assert.equal(payload.booking.status, "cancelled");
  const availability = await (await get(`/api/bookings?date=${tomorrow()}`)).json();
  assert.deepEqual(availability.bookedTimes, []);
});

test("pré-reserva expirada libera o horário e permite nova reserva", async () => {
  await book();
  db.prepare("UPDATE bookings SET hold_expires_at = ?1").run(new Date(Date.now() - 60000).toISOString());
  const availability = await (await get(`/api/bookings?date=${tomorrow()}`)).json();
  assert.deepEqual(availability.bookedTimes, []);
  const second = await book({ customerName: "Outra cliente", phone: "11966665555" });
  assert.equal(second.response.status, 201);
});

test("reserva em horário ocupado responde 409 com o horário em conflito", async () => {
  await book();
  const second = await book({ customerName: "Outra cliente", phone: "11966665555" });
  assert.equal(second.response.status, 409);
  assert.equal(second.data.code, "slot_conflict");
  assert.deepEqual(second.data.conflicts, ["09:00"]);
});

test("horário fora do expediente e data muito distante são recusados", async () => {
  const late = await book({ date: nextWeekday(), times: ["23:00"] });
  assert.equal(late.response.status, 400);
  assert.match(late.data.error, /08:00 às 20:00/);
  const far = await book({ date: new Date(Date.now() + 200 * 86400000).toISOString().slice(0, 10) });
  assert.equal(far.response.status, 400);
  assert.match(far.data.error, /120 dias/);
});

test("valor cobrado vem do servidor e ignora preço enviado pelo navegador", async () => {
  const { data } = await book({ totalCents: 1, priceCents: 1 });
  assert.equal(data.hold.totalCents, 9900);
  assert.equal(data.hold.pricing.travelFeeCentsPerVisit, 5000);
});

test("checkout sem credenciais responde 503 sem cobrar", async () => {
  const { data } = await book();
  const response = await startPayment({ request: new Request("https://site/api/payments", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: data.hold.token, method: "CHECKOUT" }) }), env: { ...env, INFINITEPAY_HANDLE: "" }, ctx });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "payment_unavailable");
});

test("rotas /api inexistentes respondem JSON 404", async () => {
  const response = apiNotFound();
  assert.equal(response.status, 404);
  assert.equal((await response.json()).error, "Rota de API não encontrada.");
});

test("checkPayment tenta de novo quando a InfinitePay falha uma vez", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    if (calls === 1) return { ok: false, status: 502, text: async () => "indisponível" };
    return { ok: true, status: 200, text: async () => JSON.stringify({ success: true, paid: true, amount: 4900, paid_amount: 4900 }) };
  };
  const result = await checkPayment(env, { orderNsu: "DS-1", transactionNsu: "abc", slug: "xyz" });
  assert.equal(result.paid, true);
  assert.equal(calls, 2);
});

test("e-mail do tutor é validado, gera eventos próprios e convite de avaliação ao concluir", async () => {
  const invalid = await book({ email: "invalido" });
  assert.equal(invalid.response.status, 400);

  await book({ email: "tutor@exemplo.com" });
  confirm();
  const code = db.prepare("SELECT code FROM bookings LIMIT 1").get().code;
  await scheduleEmailEvent(ctx, env, code, "booking_confirmed");
  const events = db.prepare("SELECT event_type FROM notification_events").all().map((row) => row.event_type);
  assert.ok(events.includes("tutor_booking_received"), "tutor recebe o pedido de reserva");
  assert.ok(events.includes("tutor_booking_confirmed"), "tutor recebe a confirmação");

  const cookie = `diniz_admin=${await createAdminSession(env.SESSION_SECRET)}`;
  const response = await adminBookings({
    request: new Request("https://site/api/admin/bookings", { method: "PATCH", headers: { "content-type": "application/json", cookie }, body: JSON.stringify({ code, action: "mark_completed" }) }),
    env,
    ctx,
  });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.ok(payload.booking.completedAt);
  const invite = db.prepare("SELECT event_type FROM notification_events WHERE event_type = 'tutor_review_invite'").get();
  assert.ok(invite, "convite de avaliação enfileirado");
});
