import { asaasRequest, error, isAdmin, json, now, paymentConfig } from "../../_lib.js";

export async function onRequestPost({ request, env }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  const config = paymentConfig(env);
  if (!config.configured) return json({ ok: false, status: "incomplete", environment: config.environment, message: "Cadastre ASAAS_API_KEY como secret do Cloudflare Pages." }, 200);
  try {
    const account = await asaasRequest(env, "/myAccount", { method: "GET" });
    return json({ ok: true, status: "connected", environment: config.environment, testedAt: now(), account: { name: account.name || account.company || null, email: account.email || null, walletId: account.walletId || null } });
  } catch (cause) {
    return json({ ok: false, status: "invalid", environment: config.environment, testedAt: now(), message: cause instanceof Error ? cause.message : "Não foi possível validar o gateway." }, 200);
  }
}
