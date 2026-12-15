import assert from "node:assert/strict";
import { test, beforeEach } from "node:test";
import {
  InfinitePayError,
  applyPaymentOutcome,
  buildTapLink,
  checkPayment,
  createCheckoutLink,
  mapInfinitePayEvent,
  phoneForCheckout,
} from "../functions/api/_infinitepay.js";
import { onRequestPost as webhook } from "../functions/api/payments/webhook.js";

const booking = {
  code: "DS-AB12",
  customer_name: "Maria Souza",
  phone: "11988887777",
  service_label: "Visita domiciliar",
  appointment_date: "2026-12-20",
  appointment_time: "10:00",
  appointment_times_json: '["10:00","17:00"]',
  total_cents: 9800,
  address_cep: "06000-000",
  address_street: "Rua A",
  address_number: "10",
  address_neighborhood: "Centro",
  address_city: "Osasco",
  address_state: "SP",
};

let calls = [];
let responder = () => ({ ok: true, status: 200, text: async () => JSON.stringify({ url: "https://checkout.infinitepay.com.br/abc" }) });

beforeEach(() => {
  calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init, body: init?.body ? JSON.parse(init.body) : null });
    return responder(url, init);
  };
});

test("cria link com valor em centavos, handle e URLs de retorno/webhook", async () => {
  const env = { INFINITEPAY_HANDLE: "$dinizsitter", PUBLIC_SITE_URL: "https://pet-amor.pages.dev" };
  const link = await createCheckoutLink(env, { booking, orderNsu: "DS-AB12-PIX-1", token: "tok123", method: "PIX" });
  assert.equal(link.url, "https://checkout.infinitepay.com.br/abc");
  const sent = calls[0];
  assert.equal(sent.url, "https://api.checkout.infinitepay.io/links");
  assert.equal(sent.init.headers["X-Api-Key"], undefined, "sem API Key não envia o header");
  assert.equal(sent.body.handle, "dinizsitter");
  assert.equal(sent.body.items[0].price, 9800);
  assert.equal(sent.body.items[0].quantity, 1);
  assert.equal(sent.body.order_nsu, "DS-AB12-PIX-1");
  assert.equal(sent.body.webhook_url, "https://pet-amor.pages.dev/api/payments/webhook");
  const redirect = new URL(sent.body.redirect_url);
  assert.equal(redirect.pathname, "/pagamento/retorno");
  assert.equal(redirect.searchParams.get("token"), "tok123");
  assert.equal(redirect.searchParams.get("order"), "DS-AB12-PIX-1");
  assert.equal(sent.body.customer.phone_number, "+5511988887777");
  assert.equal(sent.body.address.cep, "06000000");
  assert.equal(sent.body.options, undefined, "options exige API Key");
});

test("com API Key envia header e options de pagamento único e expiração", async () => {
  const env = { INFINITEPAY_API_KEY: "inchk_teste_1234567890abcdef", PUBLIC_SITE_URL: "https://pet-amor.pages.dev" };
  const expiresAt = "2026-12-14T21:30:00.000Z";
  await createCheckoutLink(env, { booking, orderNsu: "DS-AB12-PIX-2", token: "tok", method: "PIX", expiresAt });
  const sent = calls[0];
  assert.equal(sent.init.headers["X-Api-Key"], "inchk_teste_1234567890abcdef");
  assert.equal(sent.body.handle, undefined);
  assert.equal(sent.body.options.single_payment, true);
  assert.equal(sent.body.options.valid_until, expiresAt);
  assert.deepEqual(sent.body.options.payment_methods_enabled, ["pix"]);
});

test("com API Key não envia handle, mesmo com as duas variáveis configuradas", async () => {
  const env = { INFINITEPAY_API_KEY: "inchk_teste_1234567890abcdef", INFINITEPAY_HANDLE: "Diniz-maris", PUBLIC_SITE_URL: "https://pet-amor.pages.dev" };
  await createCheckoutLink(env, { booking, orderNsu: "DS-AB12-PIX-3", token: "tok", method: "PIX" });
  const sent = calls[0];
  assert.equal(sent.init.headers["X-Api-Key"], "inchk_teste_1234567890abcdef");
  assert.equal(sent.body.handle, undefined, "a chave identifica a conta; handle junto causa 403");
});

test("recusa valor abaixo do mínimo de R$ 1,00", async () => {
  const env = { INFINITEPAY_HANDLE: "dinizsitter" };
  await assert.rejects(
    () => createCheckoutLink(env, { booking: { ...booking, total_cents: 50 }, orderNsu: "x" }),
    (error) => error instanceof InfinitePayError && error.code === "invalid_amount",
  );
  assert.equal(calls.length, 0, "não deve chamar a API");
});

test("mapeia 403 para diagnóstico de contas diferentes", async () => {
  responder = () => ({ ok: false, status: 403, text: async () => JSON.stringify({ message: "handle and key mismatch" }) });
  const env = { INFINITEPAY_HANDLE: "dinizsitter", INFINITEPAY_API_KEY: "inchk_x" };
  await assert.rejects(
    () => createCheckoutLink(env, { booking, orderNsu: "x" }),
    (error) => {
      assert.equal(error.status, 403);
      assert.match(error.diagnosis.title, /Acesso negado/);
      return true;
    },
  );
});

test("payment_check exige os três identificadores e mapeia o resultado", async () => {
  const env = { INFINITEPAY_HANDLE: "dinizsitter" };
  const skipped = await checkPayment(env, { orderNsu: "DS-1" });
  assert.equal(skipped.skipped, true);
  assert.equal(calls.length, 0);

  responder = () => ({ ok: true, status: 200, text: async () => JSON.stringify({ success: true, paid: true, amount: 9800, paid_amount: 9980, installments: 3, capture_method: "credit_card" }) });
  const result = await checkPayment(env, { orderNsu: "DS-1", transactionNsu: "nsu-1", slug: "slug-1" });
  assert.equal(result.paid, true);
  assert.equal(result.amount, 9800);
  assert.equal(result.installments, 3);
  assert.equal(result.captureMethod, "CREDIT_CARD");
  assert.equal(calls[0].url, "https://api.checkout.infinitepay.io/payment_check");
});

test("eventos da InfinitePay mapeiam para os status do sistema", () => {
  assert.equal(mapInfinitePayEvent("paid"), "approved");
  assert.equal(mapInfinitePayEvent("settled"), "approved");
  assert.equal(mapInfinitePayEvent("refunded"), "refunded");
  assert.equal(mapInfinitePayEvent("canceled"), "cancelled");
  assert.equal(mapInfinitePayEvent("payment_failed"), "refused");
  assert.equal(mapInfinitePayEvent("created"), "pending");
});

test("deep link do InfiniteTap respeita mínimo, parcelas e handle sem $", () => {
  const link = buildTapLink({ handle: "$loja", amountCents: 5000, method: "credit", installments: 20, orderId: "DS-1-TAP", resultUrl: "https://site/api/payments/tap-return?order=1" });
  const parsed = new URL(link);
  assert.equal(parsed.protocol, "infinitepaydash:");
  assert.equal(parsed.host, "infinitetap-app");
  assert.equal(parsed.searchParams.get("amount"), "5000");
  assert.equal(parsed.searchParams.get("installments"), "12");
  assert.equal(parsed.searchParams.get("handle"), "loja");
  assert.equal(parsed.searchParams.get("result_url"), "https://site/api/payments/tap-return?order=1");
  assert.equal(buildTapLink({ amountCents: 10, orderId: "x" }).includes("amount=100"), true);
  assert.equal(phoneForCheckout("11988887777"), "+5511988887777");
});

function fakeDb(tx, bookings = {}) {
  const log = [];
  return {
    log,
    prepare(sql) {
      let params = [];
      const stmt = {
        bind(...args) { params = args; return stmt; },
        async first() {
          log.push(["first", sql, params]);
          if (/FROM payment_transactions WHERE id = \?1/.test(sql)) return tx;
          if (/FROM payment_transactions WHERE external_reference = \?1/.test(sql)) return tx;
          if (/FROM bookings WHERE code = \?1/.test(sql)) return bookings[tx.booking_code] || null;
          return null;
        },
        async all() { return { results: [] }; },
        async run() { log.push(["run", sql, params]); return { success: true }; },
      };
      return stmt;
    },
  };
}

test("valor divergente não confirma reserva e vai para análise", async () => {
  const tx = { id: "t1", booking_code: "DS-AB12", amount_cents: 9800, status: "pending", installments: 1, provider_events: null };
  const db = fakeDb(tx);
  const result = await applyPaymentOutcome({ DB: db }, { waitUntil() {} }, tx, { status: "approved", amountCents: 5000, source: "webhook" });
  assert.equal(result.status, "review");
  const update = db.log.find(([kind, sql]) => kind === "run" && /UPDATE payment_transactions/.test(sql));
  assert.equal(update[2][0], "review");
  assert.equal(db.log.some(([kind, sql]) => kind === "run" && /UPDATE bookings SET status = 'confirmed'/.test(sql)), false);
});

test("webhook só confirma depois do payment_check", async () => {
  const tx = { id: "t1", booking_code: "DS-AB12", amount_cents: 9800, status: "pending", installments: 1, provider_events: null, last_event_id: null };
  const db = fakeDb(tx);
  const env = { DB: db, INFINITEPAY_HANDLE: "dinizsitter" };
  responder = () => ({ ok: true, status: 200, text: async () => JSON.stringify({ success: true, paid: false }) });
  const body = JSON.stringify({ invoice_slug: "slug-1", order_nsu: "DS-AB12-PIX-1", transaction_nsu: "nsu-1", amount: 9800 });
  const makeRequest = () => new Request("https://pet-amor.pages.dev/api/payments/webhook", { method: "POST", body });
  const response = await webhook({ request: makeRequest(), env, ctx: { waitUntil() {} } });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.notEqual(payload.status, "approved");
  assert.equal(db.log.some(([kind, sql, params]) => kind === "run" && /UPDATE payment_transactions/.test(sql) && params?.[0] === "approved"), false);

  responder = () => ({ ok: true, status: 200, text: async () => JSON.stringify({ success: true, paid: true, amount: 9800, installments: 1, capture_method: "pix" }) });
  const ok = await webhook({ request: makeRequest(), env, ctx: { waitUntil() {} } });
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).status, "approved");
  assert.equal(db.log.some(([kind, sql, params]) => kind === "run" && /UPDATE payment_transactions/.test(sql) && params?.[0] === "approved"), true);
});

test("webhook ignora notificação de pedido desconhecido", async () => {
  const db = fakeDb(null);
  const env = { DB: db, INFINITEPAY_HANDLE: "dinizsitter" };
  const body = JSON.stringify({ invoice_slug: "s", order_nsu: "desconhecido", transaction_nsu: "n" });
  const response = await webhook({ request: new Request("https://x/api/payments/webhook", { method: "POST", body }), env, ctx: { waitUntil() {} } });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).ignored, true);
  assert.equal(calls.length, 0, "não consulta a API para pedido desconhecido");
});
