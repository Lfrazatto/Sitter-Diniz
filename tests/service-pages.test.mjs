import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { sitemapXml } from "../scripts/site-files.mjs";
import { SERVICE_SEO, applyServiceHead, serviceHead } from "../functions/api/_serviceSeo.js";

const root = new URL("..", import.meta.url);
const content = readFileSync(new URL("client/src/lib/servicesContent.ts", root), "utf8");
const sitemap = sitemapXml("https://pet-amor.pages.dev");
const redirects = readFileSync(new URL("client/public/_redirects", root), "utf8");

const slugs = [...content.matchAll(/slug:\s*"([^"]+)"/g)].map((match) => match[1]);

test("cada serviço tem uma página individual", () => {
  assert.equal(slugs.length, 7);
  assert.equal(new Set(slugs).size, slugs.length);
});

test("SEO do middleware cobre exatamente os mesmos slugs", () => {
  assert.deepEqual(Object.keys(SERVICE_SEO).sort(), [...slugs].sort());
});

test("sitemap lista todas as páginas de serviço", () => {
  for (const slug of slugs) assert.ok(sitemap.includes(`/servicos/${slug}`), `sitemap sem ${slug}`);
});

test("redirects e rotas aceitam /servicos/:slug", () => {
  assert.match(redirects, /^\/servicos\/\* \/index\.html 200$/m);
});

test("HTML de serviço recebe título, canonical, JSON-LD e noscript", () => {
  const head = serviceHead("banho-simples");
  assert.match(head, /<title>Banho simples em casa/);
  assert.match(head, /rel="canonical" href="https:\/\/pet-amor\.pages\.dev\/servicos\/banho-simples"/);
  assert.match(head, /application\/ld\+json/);
  const html = '<html><head><title>Home</title><meta name="description" content="x" /><link rel="canonical" href="https://pet-amor.pages.dev/" /></head><body><div id="root"></div></body></html>';
  const result = applyServiceHead(html, "banho-simples");
  assert.ok(!result.includes("<title>Home</title>"));
  assert.ok(!result.includes('content="x"'));
  assert.equal(result.match(/rel="canonical"/g).length, 1);
  assert.match(result, /<noscript>/);
});

test("slug inexistente não altera o HTML", () => {
  const html = "<html><head><title>Home</title></head><body><div id=\"root\"></div></body></html>";
  assert.equal(applyServiceHead(html, "nao-existe"), html);
});
