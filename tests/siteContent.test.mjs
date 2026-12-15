import assert from "node:assert/strict";
import test from "node:test";
import { onRequestDelete, onRequestGet, onRequestPut } from "../functions/api/site-content.js";

const req = (body, init = {}) => new Request("https://x.test/api/site-content", { method: init.method || "POST", body: body ? JSON.stringify(body) : undefined, headers: { "content-type": "application/json", ...(init.headers || {}) } });

test("GET sem banco devolve conteúdo vazio (a página usa o padrão em código)", async () => {
  const response = await onRequestGet({ env: {} });
  assert.deepEqual(await response.json(), { content: {} });
});

test("PUT e DELETE sem login respondem 401", async () => {
  assert.equal((await onRequestPut({ request: req({ content: { "footer.text": "x" } }), env: {} })).status, 401);
  assert.equal((await onRequestDelete({ request: req(null, { method: "DELETE" }), env: {} })).status, 401);
});

