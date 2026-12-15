import { totpEnabled, verifyTotp } from "../_totp.js";
import { adminCookie, auditLog, clearAdminCookie, clearRateLimit, clientIp, createAdminSession, ensureSecuritySchema, error, isAdmin, json, passwordMatches, rateLimit, readJson } from "../_lib.js";

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const BLOCK_MS = 15 * 60 * 1000;

export async function onRequestGet({ request, env }) {
  return json({ authenticated: await isAdmin(request, env), totp: totpEnabled(env) });
}

export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET) return error("O acesso administrativo ainda não foi configurado no Cloudflare.", 503);
  await ensureSecuritySchema(env);

  const ip = clientIp(request);
  const perIp = await rateLimit(env, `login:${ip}`, { limit: MAX_ATTEMPTS, windowMs: WINDOW_MS, blockMs: BLOCK_MS });
  const global = perIp.allowed ? await rateLimit(env, "login:global", { limit: 30, windowMs: 60 * 60 * 1000, blockMs: 5 * 60 * 1000 }) : { allowed: true, retryAfter: 0 };
  if (!perIp.allowed || !global.allowed) {
    const retryAfter = Math.max(perIp.retryAfter || 0, global.retryAfter || 0) || 60;
    await auditLog(env, "login_blocked", null, request);
    const minutes = Math.max(1, Math.ceil(retryAfter / 60));
    return json({ error: `Muitas tentativas. Tente novamente em ${minutes} ${minutes === 1 ? "minuto" : "minutos"}.` }, 429, { "retry-after": String(retryAfter) });
  }

  const body = await readJson(request);
  const password = String(body?.password || "").slice(0, 200);
  if (!(await passwordMatches(password, env.ADMIN_PASSWORD))) {
    await auditLog(env, "login_failed", null, request);
    // Mensagem única para senha errada ou campo vazio: não confirma hipóteses.
    return json({ error: "Não foi possível entrar. Confira a senha e tente novamente." }, 401);
  }

  // 2FA opcional: só exige código quando ADMIN_TOTP_SECRET está configurado.
  if (totpEnabled(env)) {
    const code = String(body?.code || "").replace(/\D/g, "").slice(0, 6);
    if (!(await verifyTotp(env.ADMIN_TOTP_SECRET, code))) {
      await auditLog(env, code ? "login_totp_failed" : "login_totp_required", null, request);
      return json({ error: code ? "Código do autenticador inválido ou expirado." : "Informe o código de 6 dígitos do seu autenticador.", totpRequired: true }, 401);
    }
  }

  await clearRateLimit(env, `login:${ip}`);
  await auditLog(env, "login_success", null, request);
  const session = await createAdminSession(env.SESSION_SECRET);
  return json({ authenticated: true }, 200, { "set-cookie": adminCookie(session) });
}

export async function onRequestDelete({ request, env }) {
  await auditLog(env, "logout", null, request);
  return json({ authenticated: false }, 200, { "set-cookie": clearAdminCookie() });
}
