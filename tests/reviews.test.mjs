import assert from "node:assert/strict";
import { test, beforeEach } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { onRequestGet as listReviews, onRequestPost as createReview } from "../functions/api/reviews.js";
import { onRequestGet as listGallery } from "../functions/api/gallery.js";
import { onRequestGet as adminList, onRequestPatch as adminPatch } from "../functions/api/admin/reviews.js";
import { onRequestGet as getMedia } from "../functions/api/media/[[path]].js";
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
let cookie;

beforeEach(async () => {
  db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
  env = { DB: d1Adapter(db), ADMIN_PASSWORD: "senha-forte", SESSION_SECRET: "segredo" };
  cookie = `diniz_admin=${await createAdminSession(env.SESSION_SECRET)}`;
});

const body = (overrides = {}) => ({
  name: "Ana Lima",
  petName: "Bidu",
  service: "Visita domiciliar",
  rating: 5,
  message: "A Mariana cuidou muito bem do Bidu durante a viagem, com fotos todos os dias.",
  consentDisplay: true,
  ...overrides,
});

function submit(overrides = {}, headers = {}) {
  return createReview({
    request: new Request("https://site/api/reviews", {
      method: "POST",
      headers: { "content-type": "application/json", "cf-connecting-ip": "203.0.113.77", ...headers },
      body: JSON.stringify(body(overrides)),
    }),
    env,
  });
}

test("depoimento novo fica pendente e não aparece na lista pública", async () => {
  const response = await submit();
  assert.equal(response.status, 201);
  const publicList = await (await listReviews({ env })).json();
  assert.deepEqual(publicList.reviews, []);
  assert.equal(db.prepare("SELECT status FROM reviews").get().status, "pending");
});

test("foto do pet é armazenada no R2 e só fica pública após aprovação", async () => {
  const storedObjects = new Map();
  env.MEDIA = {
    async put(key, bytes, options) { storedObjects.set(key, { bytes, options }); },
    async get(key) {
      const object = storedObjects.get(key);
      if (!object) return null;
      return {
        body: object.bytes,
        httpEtag: '"test-etag"',
        writeHttpMetadata(headers) { headers.set("content-type", object.options.httpMetadata.contentType); },
      };
    },
  };
  const photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/7uoAAAAASUVORK5CYII=";
  const response = await submit({ photo }, { "cf-connecting-ip": "203.0.113.88" });
  assert.equal(response.status, 201);
  assert.equal(storedObjects.size, 1);
  const row = db.prepare("SELECT id, photo_key, photo_url, status FROM reviews").get();
  assert.match(row.photo_key, /^reviews\/[0-9a-f-]+\.png$/);
  assert.equal(row.photo_url, `/api/media/${row.photo_key}`);
  assert.equal(row.status, "pending");

  const pending = await listReviews({ env });
  assert.equal((await pending.json()).photoUpload, true);
  assert.deepEqual((await (await listReviews({ env })).json()).reviews, []);

  const approved = await adminPatch({
    request: new Request("https://site/api/admin/reviews", {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ type: "review", action: "approve", id: row.id }),
    }),
    env,
  });
  assert.equal(approved.status, 200);
  const publicReview = (await (await listReviews({ env })).json()).reviews[0];
  assert.equal(publicReview.photoUrl, row.photo_url);

  const media = await getMedia({ env, params: { path: row.photo_key } });
  assert.equal(media.status, 200);
  assert.equal(media.headers.get("content-type"), "image/png");
});

test("validação exige autorização de publicação, nota e texto mínimo", async () => {
  const cases = [
    { consentDisplay: false },
    { rating: 0 },
    { message: "curto" },
    { service: "Serviço inventado" },
  ];
  for (const [index, overrides] of cases.entries()) {
    const response = await submit(overrides, { "cf-connecting-ip": `198.51.100.${index + 1}` });
    assert.equal(response.status, 400);
  }
  assert.equal(db.prepare("SELECT COUNT(*) AS total FROM reviews").get().total, 0);
});

test("honeypot aceita sem gravar e limita tentativas por IP", async () => {
  const bot = await submit({ website: "http://spam" }, { "cf-connecting-ip": "198.51.100.50" });
  assert.equal(bot.status, 200);
  const table = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'reviews'").get();
  const total = table ? db.prepare("SELECT COUNT(*) AS total FROM reviews").get().total : 0;
  assert.equal(total, 0, "honeypot não pode gravar avaliações");
  for (let index = 0; index < 3; index += 1) assert.equal((await submit()).status, 201);
  const blocked = await submit();
  assert.equal(blocked.status, 429);
});

test("aprovação publica o depoimento e despublicar o esconde", async () => {
  await submit();
  const id = db.prepare("SELECT id FROM reviews").get().id;
  const auth = { cookie };
  const admin = { request: new Request("https://site/api/admin/reviews", { method: "PATCH", headers: { "content-type": "application/json", ...auth }, body: JSON.stringify({ type: "review", action: "approve", id }) }), env };
  assert.equal((await adminPatch(admin)).status, 200);
  const published = await (await listReviews({ env })).json();
  assert.equal(published.reviews.length, 1);
  assert.equal(published.reviews[0].petName, "Bidu");
  assert.equal(published.reviews[0].bookingCode, undefined);

  const hide = { request: new Request("https://site/api/admin/reviews", { method: "PATCH", headers: { "content-type": "application/json", ...auth }, body: JSON.stringify({ type: "review", action: "hide", id }) }), env };
  await adminPatch(hide);
  assert.deepEqual((await (await listReviews({ env })).json()).reviews, []);
});

test("painel administrativo exige sessão", async () => {
  const response = await adminList({ request: new Request("https://site/api/admin/reviews"), env });
  assert.equal(response.status, 401);
});

test("galeria pública lista apenas fotos ativas", async () => {
  const created = await adminPatch({
    request: new Request("https://site/api/admin/reviews", {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ type: "gallery", action: "create", title: "Mel", imageUrl: "https://exemplo.com/mel.jpg" }),
    }),
    env,
  });
  assert.equal(created.status, 201);
  const photos = await (await listGallery({ env })).json();
  assert.equal(photos.photos.length, 1);
  assert.equal(photos.photos[0].title, "Mel");
});
