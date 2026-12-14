import { json } from "./_lib.js";

/** Rotas /api inexistentes respondem JSON 404 em vez de devolver o HTML do site. */
export function onRequest() {
  return json({ error: "Rota de API não encontrada." }, 404);
}
