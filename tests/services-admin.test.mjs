import assert from "node:assert/strict";
import { test } from "node:test";
import { PACKAGE_PRICES_CENTS } from "../shared/commercialPricing.js";
import { onRequestGet, onRequestPut } from "../functions/api/admin/settings.js";
import { onRequestGet as getPublicSettings } from "../functions/api/settings.js";
import { configuredServiceCatalog, configuredServices, createAdminSession, encryptText, normalizeServiceCatalog } from "../functions/api/_lib.js";

function settingsAdapter() {
  const values = new Map();
  return {
    values,
    prepare(sql) {
      let args = [];
      const statement = {
        bind(...input) { args = input; return statement; },
        async first() {
          if (sql.includes("SELECT encrypted_value FROM private_settings")) {
            const encrypted = values.get(args[0]);
            return encrypted ? { encrypted_value: encrypted } : null;
          }
          return null;
        },
        async run() {
          if (sql.includes("INSERT INTO private_settings")) values.set(args[0], args[1]);
          return { success: true };
        },
      };
      return statement;
    },
    async batch(statements) { const results = []; for (const statement of statements) results.push(await statement.run()); return results; },
  };
}

async function makeEnv() {
  return {
    DB: settingsAdapter(),
    SESSION_SECRET: "test-session-secret",
    DATA_ENCRYPTION_KEY: "test-encryption-key",
    INFINITEPAY_HANDLE: "",
  };
}

async function adminRequest(env, method, body) {
  const cookie = `diniz_admin=${await createAdminSession(env.SESSION_SECRET)}`;
  return new Request("https://site/api/admin/settings", {
    method,
    headers: { cookie, ...(body ? { "content-type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

test("catálogo padrão e configuração antiga mantêm serviços e preços atuais sem reativar serviço arquivado", () => {
  const defaults = normalizeServiceCatalog(null);
  assert.equal(defaults.find((item) => item.id === "viagem").priceCents, 4900);
  assert.equal(defaults.find((item) => item.id === "fluido").priceCents, 6000);
  assert.equal(defaults.some((item) => item.id === "alimentacao"), false);

  const oldFormat = [{ id: "viagem", priceCents: 5100, duration: 90 }];
  const legacy = normalizeServiceCatalog(JSON.stringify(oldFormat));
  assert.deepEqual(legacy.find((item) => item.id === "viagem"), { id: "viagem", title: "Visita domiciliar", priceCents: 5100, duration: 90, active: true });
  assert.equal(legacy.some((item) => item.id === "alimentacao"), false);
});

test("serviço personalizado ativo aparece no backend e serviço arquivado deixa de aceitar novas reservas", async () => {
  const env = await makeEnv();
  const initial = normalizeServiceCatalog(null);
  initial.push({ id: "medicacao-domiciliar", title: "Medicação domiciliar", priceCents: 2900, duration: 30, active: true });
  initial.find((item) => item.id === "banho").active = false;
  env.DB.values.set("service_catalog", await encryptText(JSON.stringify(initial), env.DATA_ENCRYPTION_KEY));
  const active = await configuredServices(env);
  assert.equal(active["medicacao-domiciliar"].priceCents, 2900);
  assert.equal(active.banho, undefined);
  assert.equal(active.viagem.priceCents, 4900);
});

test("API admin permite adicionar e arquivar reversivelmente, mantendo acesso protegido", async () => {
  const env = await makeEnv();
  const unauthorized = await onRequestPut({ request: new Request("https://site/api/admin/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ services: [] }) }), env });
  assert.equal(unauthorized.status, 401);

  const catalog = normalizeServiceCatalog(null);
  catalog.push({ id: "medicacao-domiciliar", title: "Medicação domiciliar", priceCents: 2900, duration: 30, active: true });
  catalog.find((item) => item.id === "banho").active = false;
  const saved = await onRequestPut({ request: await adminRequest(env, "PUT", { services: catalog }), env });
  assert.equal(saved.status, 200);
  const savedBody = await saved.json();
  assert.equal(savedBody.services.find((item) => item.id === "medicacao-domiciliar").active, true);
  assert.equal(savedBody.services.find((item) => item.id === "banho").active, false);

  const invalidCatalog = savedBody.services.filter((item) => item.id !== "viagem");
  const rejected = await onRequestPut({ request: await adminRequest(env, "PUT", { services: invalidCatalog }), env });
  assert.equal(rejected.status, 400);

  const loaded = await onRequestGet({ request: await adminRequest(env, "GET"), env });
  assert.equal(loaded.status, 200);
  const loadedBody = await loaded.json();
  assert.equal(loadedBody.services.find((item) => item.id === "medicacao-domiciliar").title, "Medicação domiciliar");
  assert.equal(loadedBody.services.find((item) => item.id === "banho").active, false);
});

test("leitura comercial usa preços autorizados em memória e preserva o D1 até um salvamento explícito", async () => {
  const env = await makeEnv();
  const legacy = normalizeServiceCatalog(null).map((service) => service.id === "viagem"
    ? { ...service, priceCents: 3000, duration: 90, active: false }
    : service);
  legacy.push({ id: "medicacao-domiciliar", title: "Medicação domiciliar", priceCents: 2900, duration: 30, active: true });
  const encryptedLegacy = await encryptText(JSON.stringify(legacy), env.DATA_ENCRYPTION_KEY);
  env.DB.values.set("service_catalog", encryptedLegacy);

  const loaded = await onRequestGet({ request: await adminRequest(env, "GET"), env });
  assert.equal(loaded.status, 200);
  const body = await loaded.json();
  assert.equal(body.services.find((service) => service.id === "viagem").priceCents, 4900);
  assert.equal(body.services.find((service) => service.id === "viagem").duration, 90);
  assert.equal(body.services.find((service) => service.id === "viagem").active, false);
  assert.deepEqual(body.commercialPricing.packagePricesCents.fluido, [84000, 168000, 252000, 336000]);
  assert.equal(env.DB.values.get("service_catalog"), encryptedLegacy);
  assert.equal(env.DB.values.has("commercial_pricing"), false);
  const persisted = await configuredServiceCatalog(env);
  assert.equal(persisted.find((service) => service.id === "viagem").priceCents, 3000);
  assert.equal(persisted.find((service) => service.id === "medicacao-domiciliar").priceCents, 2900);
  assert.equal((await configuredServices(env)).viagem, undefined, "serviço arquivado permanece fora das reservas públicas");
});

test("GET público não grava migração no D1", async () => {
  const env = await makeEnv();
  const legacy = normalizeServiceCatalog(null).map((service) => service.id === "viagem" ? { ...service, priceCents: 3000 } : service);
  const encryptedLegacy = await encryptText(JSON.stringify(legacy), env.DATA_ENCRYPTION_KEY);
  env.DB.values.set("service_catalog", encryptedLegacy);
  const response = await getPublicSettings({ env });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.services.find((service) => service.id === "viagem").priceCents, 4900);
  assert.equal(env.DB.values.get("service_catalog"), encryptedLegacy);
  assert.equal(env.DB.values.has("commercial_pricing"), false);
});

test("configuração inválida combinada não grava parcialmente serviços no D1", async () => {
  const services = normalizeServiceCatalog(null).map((service) => service.id === "viagem" ? { ...service, priceCents: 12345 } : service);
  const invalidValues = [
    { travelFeeCents: 5000, packagePricesCents: { ...Object.fromEntries(Object.entries(PACKAGE_PRICES_CENTS).map(([id, prices]) => [id, [...prices]])), banho: [1, 2, 3, 4] } },
    [],
    null,
    "inválido",
    true,
  ];
  for (const commercialPricing of invalidValues) {
    const env = await makeEnv();
    const before = new Map(env.DB.values);
    const rejected = await onRequestPut({ request: await adminRequest(env, "PUT", { services, commercialPricing }), env });
    assert.equal(rejected.status, 400);
    assert.deepEqual(env.DB.values, before);
  }
});

test("admin altera taxa e pacotes, mas não consegue remover a inclusão de locomoção", async () => {
  const env = await makeEnv();
  const commercialPricing = {
    travelFeeCents: 6250,
    packagePricesCents: {
      viagem: [68600, 137200, 205800, 274400],
      pos: [75600, 151200, 226800, 302400],
      passeios: [56000, 112000, 168000, 224000],
      fluido: [84000, 168000, 252000, 336000],
      especiais: [63000, 126000, 189000, 252000],
    },
    packageTravelIncluded: false,
  };
  const saved = await onRequestPut({ request: await adminRequest(env, "PUT", { commercialPricing }), env });
  assert.equal(saved.status, 200);
  const savedBody = await saved.json();
  assert.equal(savedBody.commercialPricing.travelFeeCents, 6250);
  assert.equal(savedBody.commercialPricing.packageTravelIncluded, true);

  const loaded = await onRequestGet({ request: await adminRequest(env, "GET"), env });
  const loadedBody = await loaded.json();
  assert.equal(loadedBody.commercialPricing.travelFeeCents, 6250);
  assert.equal(loadedBody.commercialPricing.packageTravelIncluded, true);

  const invalid = { ...commercialPricing, packagePricesCents: { ...commercialPricing.packagePricesCents, banho: [100, 200, 300, 400] } };
  const rejected = await onRequestPut({ request: await adminRequest(env, "PUT", { commercialPricing: invalid }), env });
  assert.equal(rejected.status, 400);
});
