import { AsaasError, asaasConfig, asaasRequest, json, sha256Hex } from "./_lib.js";

// Endpoint temporário de verificação. Só responde com um token de uso único
// registrado no D1; é removido logo após a validação da integração.
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const token = String(url.searchParams.get("t") || "").trim();
  if (!token || !env.DB) return new Response("Not found", { status: 404 });
  const row = await env.DB.prepare("SELECT token_hash, expires_at FROM asaas_diag_tokens WHERE token_hash = ?1").bind(await sha256Hex(token)).first();
  if (!row || Date.parse(row.expires_at) < Date.now()) return new Response("Not found", { status: 404 });
  const config = asaasConfig(env);
  try {
    const started = Date.now();
    const account = await asaasRequest(env, "/myAccount", { method: "GET" });
    return json({ ok: true, httpStatus: 200, latencyMs: Date.now() - started, environment: config.environment, baseUrl: config.baseUrl, userAgent: config.userAgent, key: config.key, account: { name: account.name || account.company || null, email: account.email || null, walletId: account.walletId || null } });
  } catch (cause) {
    if (cause instanceof AsaasError) return json({ ok: false, environment: config.environment, baseUrl: config.baseUrl, key: config.key, status: cause.status, code: cause.code, asaasMessage: cause.description, diagnosis: cause.diagnosis });
    return json({ ok: false, environment: config.environment, baseUrl: config.baseUrl, error: String(cause) });
  }
}
