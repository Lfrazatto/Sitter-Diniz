import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sitemapXml } from "../scripts/site-files.mjs";

const data = readFileSync(new URL("../client/src/lib/neighborhoods.ts", import.meta.url), "utf8");
const middleware = readFileSync(new URL("../functions/_middleware.js", import.meta.url), "utf8");
const sitemap = sitemapXml("https://pet-amor.pages.dev");

const slugs = [...data.matchAll(/slug: "([^"]+)"/g)].map((match) => match[1]);

test("seis bairros com slugs únicos", () => {
  assert.equal(slugs.length, 6);
  assert.equal(new Set(slugs).size, 6);
  for (const slug of ["centro", "km-18", "presidente-altino", "vila-yara", "jardim-dabril", "bela-vista"]) {
    assert.ok(slugs.includes(slug), `bairro ${slug} ausente`);
  }
});

test("cada bairro tem título, descrição e três parágrafos próprios", () => {
  const blocks = data.split(/\n  \{\n    slug: "/).slice(1);
  assert.equal(blocks.length, 6);
  for (const block of blocks) {
    const title = block.match(/metaTitle: "([^"]+)"/)?.[1] || "";
    const description = block.match(/metaDescription: "([^"]+)"/)?.[1] || "";
    const paragraphs = (block.match(/^      "/gm) || []).length;
    assert.ok(title.length >= 40 && title.length <= 75, `título fora do ideal: ${title}`);
    assert.ok(description.length >= 120 && description.length <= 170, `descrição fora do ideal: ${description}`);
    assert.ok(paragraphs >= 3, "parágrafos insuficientes");
  }
});

test("bairros estão nas rotas SPA, no sitemap e no menu", () => {
  assert.match(middleware, /"\/bairros"/);
  assert.match(middleware, /startsWith\("\/bairros\/"\)/);
  for (const slug of slugs) assert.ok(sitemap.includes(`/bairros/${slug}`), `sitemap sem ${slug}`);
});
