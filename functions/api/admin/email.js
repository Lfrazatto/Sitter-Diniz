import { error, isAdmin, json, now, readJson, savePrivateSetting } from "../_lib.js";
import { EMAIL_EVENTS, ensureEmailSchema, notificationRecipient, processEmailEvent, publicEmailConfig, queueRefundReminders, resendConfig, retryPendingEmails, sendTestEmail, testResendConnection } from "../_email.js";
import { GMAIL_RECIPIENT, clearGmailRelayConfig, gmailRelayStatus, saveGmailRelayConfig, sendGmailTest } from "../_gmail.js";

function eventDefaults() { return Object.fromEntries(EMAIL_EVENTS.map((event) => [event, true])); }

async function settings(env) {
  const rows = await env.DB.prepare("SELECT key, value FROM notification_settings").all();
  const events = eventDefaults();
  for (const row of rows.results || []) if (row.key.startsWith("event_")) events[row.key.slice(6)] = row.value === "true";
  return events;
}

export async function onRequestGet({ request, env, ctx }) {
  await ensureEmailSchema(env);
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  await queueRefundReminders(env, ctx);
  await retryPendingEmails(env);
  if (!env.DB) return error("Banco não configurado.", 503);
  const url = new URL(request.url);
  const type = String(url.searchParams.get("type") || "").trim();
  const status = String(url.searchParams.get("status") || "").trim();
  const code = String(url.searchParams.get("code") || "").trim().toUpperCase();
  const from = String(url.searchParams.get("from") || "").trim();
  const to = String(url.searchParams.get("to") || "").trim();
  const clauses = ["channel = 'email'"]; const binds = [];
  if (type) { clauses.push("event_type = ?"); binds.push(type); }
  if (status) { clauses.push("status = ?"); binds.push(status); }
  if (code) { clauses.push("booking_code = ?"); binds.push(code); }
  if (from) { clauses.push("created_at >= ?"); binds.push(`${from}T00:00:00.000Z`); }
  if (to) { clauses.push("created_at <= ?"); binds.push(`${to}T23:59:59.999Z`); }
  const result = await env.DB.prepare(`SELECT id, booking_code, event_type, status, attempts, last_attempt_at, sent_at, provider_message_id, subject, recipient, last_error, created_at, updated_at FROM notification_events WHERE ${clauses.join(" AND ")} ORDER BY created_at DESC LIMIT 200`).bind(...binds).all();
  const stats = await env.DB.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN status IN ('pending','sending') THEN 1 ELSE 0 END) AS pending, SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed, MAX(updated_at) AS last_updated FROM notification_events WHERE channel = 'email'").first();
  const global = await env.DB.prepare("SELECT value FROM notification_settings WHERE key = 'email_enabled' LIMIT 1").first();
  const publicConfig = publicEmailConfig(env);
  const recipient = await notificationRecipient(env);
  const gmail = await gmailRelayStatus(env);
  const config = { ...publicConfig, to: gmail.configured ? GMAIL_RECIPIENT : recipient, gmailRelayConfigured: gmail.configured, gmailRecipient: GMAIL_RECIPIENT, resendConfigured: Boolean(publicConfig.apiKey && publicConfig.from && recipient), configured: gmail.configured || Boolean(publicConfig.apiKey && publicConfig.from && recipient), enabled: global?.value !== "false" && publicConfig.enabled };
  return json({ config, events: await settings(env), stats: { total: Number(stats?.total || 0), pending: Number(stats?.pending || 0), failed: Number(stats?.failed || 0), lastUpdated: stats?.last_updated || null }, history: result.results || [] });
}

export async function onRequestPut({ request, env }) {
  await ensureEmailSchema(env);
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  if (!env.DB) return error("Banco não configurado.", 503);
  const body = await readJson(request);
  const event = String(body?.event || "");
  if (event === "gmail_relay") {
    try {
      await saveGmailRelayConfig(env, body?.url, body?.secret);
      return json({ event, configured: true, recipient: GMAIL_RECIPIENT });
    } catch (cause) {
      return error(cause instanceof Error ? cause.message : "Configuração da ponte Gmail inválida.");
    }
  }
  if (event === "gmail_relay_clear") {
    try {
      await clearGmailRelayConfig(env);
      return json({ event, configured: false });
    } catch {
      return error("Não foi possível limpar a configuração da ponte Gmail.", 500);
    }
  }
  if (event === "recipient") {
    const recipient = String(body?.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) return error("Informe um e-mail administrativo válido.");
    await savePrivateSetting(env, "admin_email", recipient);
    return json({ event, email: recipient });
  }
  if (event === "global") { await env.DB.prepare("INSERT INTO notification_settings (key, value, updated_at) VALUES ('email_enabled', ?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").bind(body.enabled === false ? "false" : "true", now()).run(); return json({ event, enabled: body.enabled !== false }); }
  if (!EMAIL_EVENTS.includes(event)) return error("Evento de e-mail inválido.");
  await env.DB.prepare("INSERT INTO notification_settings (key, value, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").bind(`event_${event}`, body.enabled === false ? "false" : "true", now()).run();
  return json({ event, enabled: body.enabled !== false });
}

export async function onRequestPost({ request, env }) {
  await ensureEmailSchema(env);
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  if (!env.DB) return error("Banco não configurado.", 503);
  const body = await readJson(request);
  const action = String(body?.action || "connection");
  const config = resendConfig(env);
  if (action === "gmail_test") {
    try { const data = await sendGmailTest(env); return json({ ok: true, id: data?.id || null, message: "E-mail de teste enviado pela ponte Gmail." }); }
    catch (cause) { return json({ ok: false, error: cause instanceof Error ? cause.message : "Falha no teste pelo Gmail." }, 502); }
  }
  if (action === "connection") {
    if (!config.apiKey) return json({ ok: false, error: "Configure RESEND_API_KEY nos secrets do backend." }, 503);
    try { await testResendConnection(env); return json({ ok: true, message: "A API do Resend respondeu com sucesso." }); } catch (cause) { return json({ ok: false, httpStatus: cause?.httpStatus || null, error: cause instanceof Error ? cause.message : "Falha na conexão com o Resend" }, 502); }
  }
  if (action === "test_email") {
    try { const data = await sendTestEmail(env); return json({ ok: true, id: data?.id || null }); } catch (cause) { return json({ ok: false, httpStatus: cause?.httpStatus || null, error: cause instanceof Error ? cause.message : "Falha ao enviar o e-mail de teste" }, 502); }
  }
  if (action === "retry") {
    const id = String(body?.id || "");
    if (!id) return error("Informe o ID do evento para tentar novamente.");
    const row = await env.DB.prepare("SELECT id FROM notification_events WHERE id = ?1 AND channel = 'email' AND status = 'failed' LIMIT 1").bind(id).first();
    if (!row) return error("E-mail com falha não encontrado.", 404);
    const reset = await env.DB.prepare("UPDATE notification_events SET status = 'pending', attempts = CASE WHEN attempts >= 5 THEN 0 ELSE attempts END, last_error = NULL, updated_at = ?1 WHERE id = ?2 AND channel = 'email' AND status = 'failed'").bind(now(), id).run();
    if (Number(reset?.meta?.changes || 0) !== 1) return error("Este e-mail já está sendo processado. Atualize o histórico.", 409);
    await processEmailEvent(env, id);
    const result = await env.DB.prepare("SELECT status, last_error FROM notification_events WHERE id = ?1 LIMIT 1").bind(id).first();
    if (result?.status === "accepted" || result?.status === "delivered") return json({ ok: true, id, status: result.status });
    if (result?.status === "failed") return error(result.last_error || "O provedor não aceitou a notificação; tente novamente mais tarde.", 502);
    return error("O envio não foi iniciado. Confira se as notificações e este evento estão ativados e se o provedor está configurado.", 409);
  }
  return error("Ação de e-mail inválida.");
}
