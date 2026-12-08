import { adminCookie, clearAdminCookie, createAdminSession, error, json, readJson } from "../_lib.js";

export async function onRequestGet({ request, env }) {
  const { isAdmin } = await import("../_lib.js");
  return json({ authenticated: await isAdmin(request, env) });
}

export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET) return error("O acesso administrativo ainda não foi configurado no Cloudflare.", 503);
  const body = await readJson(request);
  if (String(body?.password || "") !== env.ADMIN_PASSWORD) return error("Senha inválida.", 401);
  const session = await createAdminSession(env.SESSION_SECRET);
  return json({ authenticated: true }, 200, { "set-cookie": adminCookie(session) });
}

export async function onRequestDelete() {
  return json({ authenticated: false }, 200, { "set-cookie": clearAdminCookie() });
}
