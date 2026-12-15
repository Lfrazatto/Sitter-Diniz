import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { NEIGHBORHOOD_SEO, ROUTE_SEO, applyRouteHead, routeSeo } from "../functions/api/_routeSeo.js";

test("os bairros do middleware batem com o conteúdo das páginas", async () => {
  const source = await readFile(new URL("../client/src/lib/neighborhoods.ts", import.meta.url), "utf8");
  const entries = [...source.matchAll(/slug: "([^"]+)",\s*name: "([^"]+)",\s*metaTitle: "([^"]+)",\s*metaDescription: "([^"]+)"/g)];
  assert.equal(entries.length, Object.keys(NEIGHBORHOOD_SEO).length);
  for (const [, slug, , title, description] of entries) {
    assert.equal(NEIGHBORHOOD_SEO[slug]?.title, title, `título diferente em ${slug}`);
    assert.equal(NEIGHBORHOOD_SEO[slug]?.description, description, `descrição diferente em ${slug}`);
  }
});

test("rotas públicas recebem head próprio e conteúdo sem JavaScript", () => {
  for (const path of ["/servicos", "/avaliacoes", "/sobre-a-mariana", "/bairros", "/bairros/km-18"]) {
    const info = routeSeo(path);
    assert.ok(info, `${path} deveria ter metadados`);
    assert.equal(info.title.length > 20, true);
    assert.equal(info.description.length > 50, true);
  }
  const html = applyRouteHead('<title>antigo</title><meta name="description" content="x" /><link rel="canonical" href="https://x" /><div id="root"></div>', "/bairros/centro");
  assert.match(html, /<title>Pet sitter no Centro de Osasco/);
  assert.match(html, /<link rel="canonical" href="https:\/\/pet-amor\.pages\.dev\/bairros\/centro"/);
  assert.doesNotMatch(html, /content="x"/);
  assert.match(html, /<noscript>/);
  assert.match(html, /BreadcrumbList/);
});

test("rotas privadas e desconhecidas não recebem injeção", () => {
  assert.equal(routeSeo("/admin"), null);
  assert.equal(routeSeo("/bairros/inexistente"), null);
  assert.equal(applyRouteHead("<div id=\"root\"></div>", "/qualquer"), "<div id=\"root\"></div>");
});

test("as páginas listadas têm trilha de navegação", () => {
  for (const path of Object.keys(ROUTE_SEO)) {
    const jsonld = routeSeo(path).jsonld;
    // A home usa o LocalBusiness; as demais páginas trazem o BreadcrumbList.
    if (path === "/") assert.equal(jsonld["@type"], "LocalBusiness");
    else assert.equal(jsonld["@graph"].length, 1);
  }
});
