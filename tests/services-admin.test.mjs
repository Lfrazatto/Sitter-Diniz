import assert from "node:assert/strict";
import { test } from "node:test";
import { onRequestGet, onRequestPut } from "../functions/api/admin/settings.js";
import { configuredServices, createAdminSession, normalizeServiceCatalog } from "../functions/api/_lib.js";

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
  assert.equal(defaults.find((item) => item.id === "fluido").priceCents, 2000);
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
  const { encryptText } = await import("../functions/api/_lib.js");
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
