import { now, privateSetting } from "./_lib.js";

const EVENT_LABELS = {
  new_booking: "Novo agendamento",
  booking_confirmed: "Agendamento confirmado",
  booking_cancelled: "Agendamento cancelado",
  booking_changed: "Agendamento alterado",
  payment_confirmed: "Pagamento confirmado",
  payment_pending: "Pagamento pendente",
  payment_failed: "Falha no pagamento",
  payment_refunded: "Pagamento reembolsado",
  refund_reminder_24h: "Lembrete: reembolso pendente há 24 horas",
  refund_reminder_72h: "Lembrete: reembolso pendente há 72 horas",
};

export const EMAIL_EVENTS = Object.keys(EVENT_LABELS);

export function resendConfig(env) {
  return {
    apiKey: String(env.RESEND_API_KEY || "").trim(),
    from: String(env.EMAIL_FROM || "").trim(),
    to: String(env.EMAIL_TO || "").trim(),
    enabled: String(env.EMAIL_NOTIFICATIONS_ENABLED || "true").toLowerCase() !== "false",
    environment: String(env.EMAIL_ENVIRONMENT || "production").trim(),
  };
}

let emailSchemaReady = null;

/**
 * Garante as tabelas de notificação (migração 0003). O D1 em produção foi criado
 * antes dessa migração e não tinha `notification_settings`/`notification_events`,
 * o que derrubava a criação de reservas com "no such table". A criação é
 * idempotente e executada uma vez por isolate.
 */
export function ensureEmailSchema(env) {
  if (!env?.DB) return Promise.resolve(false);
  if (!emailSchemaReady) {
    emailSchemaReady = (async () => {
      await env.DB.batch([
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS notification_events (
          id TEXT PRIMARY KEY,
          booking_code TEXT NOT NULL,
          event_type TEXT NOT NULL,
          channel TEXT NOT NULL DEFAULT 'email',
          status TEXT NOT NULL DEFAULT 'pending',
          attempts INTEGER NOT NULL DEFAULT 0,
          last_attempt_at TEXT,
          sent_at TEXT,
          last_error TEXT,
          meta_message_id TEXT,
          provider_message_id TEXT,
          subject TEXT,
          recipient TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE(booking_code, event_type)
        )`),
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS notification_settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`),
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS email_webhook_events (
          id TEXT PRIMARY KEY,
          event_type TEXT NOT NULL,
          received_at TEXT NOT NULL
        )`),
      ]);
      return true;
    })().catch(() => {
      emailSchemaReady = null;
      return false;
    });
  }
  return emailSchemaReady;
}

export function publicEmailConfig(env) {
  const config = resendConfig(env);
  return {
    configured: Boolean(config.apiKey && config.from && config.to),
    apiKeyConfigured: Boolean(config.apiKey),
    enabled: config.enabled,
    from: config.from,
    to: config.to,
    environment: config.environment,
  };
}

export async function notificationRecipient(env) {
  const configured = await privateSetting(env, "admin_email");
  return String(configured || env.EMAIL_TO || "").trim().toLowerCase();
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[character]));
}

function money(cents) { return (Number(cents || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); }
function date(value) { return String(value || "").split("-").reverse().join("/"); }
function times(row) { try { const parsed = JSON.parse(row.appointment_times_json || "[]"); return Array.isArray(parsed) && parsed.length ? parsed.join(", ") : row.appointment_time; } catch { return row.appointment_time; } }

function addressLines(row) {
  const lines = [
    ["CEP", row.address_cep], ["Estado", row.address_state], ["Cidade", row.address_city],
    ["Bairro", row.address_neighborhood], ["Rua/Avenida", row.address_street], ["Número", row.address_number],
    ["Complemento", row.address_complement], ["Referência", row.address_reference],
  ];
  return lines.filter(([, value]) => String(value || "").trim()).map(([label, value]) => `<tr><td style="padding:5px 0;color:#866f70;width:145px">${label}</td><td style="padding:5px 0;color:#392b2d">${escapeHtml(value)}</td></tr>`).join("");
}

function subjectFor(event, row) {
  const prefix = { new_booking: "NOVO AGENDAMENTO", booking_confirmed: "AGENDAMENTO CONFIRMADO", booking_cancelled: "AGENDAMENTO CANCELADO", booking_changed: "AGENDAMENTO ALTERADO", payment_confirmed: "PAGAMENTO CONFIRMADO", payment_pending: "PAGAMENTO PENDENTE", payment_failed: "FALHA NO PAGAMENTO", payment_refunded: "PAGAMENTO REEMBOLSADO" }[event] || "NOTIFICAÇÃO";
  if (event.startsWith("refund_reminder")) {
    const hours = event.endsWith("72h") ? "72 horas" : "24 horas";
    return `[REEMBOLSO PENDENTE há ${hours}] ${row.code} — ${money(row.total_cents)}`;
  }
  return `[${prefix}] Pet Sitter${event === "new_booking" && row.customer_name ? ` — ${row.customer_name}` : ""}`;
}

export function buildEmail(event, row) {
  const label = EVENT_LABELS[event] || event;
  const cancellation = event === "booking_cancelled" ? `<div style="margin-top:16px;padding:12px;background:#fff1f0;border-radius:8px"><b>Motivo do cancelamento</b><br>${escapeHtml(row.cancellation_reason || "Não informado")}</div>` : "";
  const reminderHours = event === "refund_reminder_72h" ? "72 horas" : event === "refund_reminder_24h" ? "24 horas" : "";
  const reminder = reminderHours ? `<div style="margin-top:16px;padding:12px;background:#fff1f0;border-radius:8px"><b>Reembolso pendente há mais de ${reminderHours}</b><br>O estorno ainda não foi concluído. Abra o App ou a Conta Web da InfinitePay, estorne a venda de ${money(row.total_cents)} e depois clique em <b>Concluir reembolso</b> no painel Financeiro. A cliente ${escapeHtml(row.customer_name)} aguarda a devolução.</div>` : "";
  const paymentMessage = event === "payment_failed" ? `<div style="margin-top:16px;padding:12px;background:#fff1f0;border-radius:8px"><b>Falha retornada pelo provedor</b><br>${escapeHtml(row.last_error || "Verifique o histórico do pagamento")}</div>` : "";
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#fffaf7;font-family:Arial,sans-serif;color:#392b2d"><div style="max-width:680px;margin:0 auto;padding:28px 18px"><div style="background:#7b334b;color:#fff;padding:22px 24px;border-radius:14px 14px 0 0"><div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;opacity:.8">Diniz Sitter</div><h1 style="font-size:24px;margin:10px 0 0">${label}</h1></div><div style="background:#fff;border:1px solid #ead8d4;border-top:0;padding:24px;border-radius:0 0 14px 14px"><h2 style="font-size:16px;color:#7b334b;margin:0 0 12px">Dados do cliente</h2><table style="width:100%;border-collapse:collapse;font-size:14px"><tr><td style="padding:5px 0;color:#866f70;width:145px">Nome</td><td style="padding:5px 0">${escapeHtml(row.customer_name)}</td></tr><tr><td style="padding:5px 0;color:#866f70">Telefone</td><td style="padding:5px 0">${escapeHtml(row.phone)}</td></tr></table><h2 style="font-size:16px;color:#7b334b;margin:24px 0 12px">Pet e serviço</h2><table style="width:100%;border-collapse:collapse;font-size:14px"><tr><td style="padding:5px 0;color:#866f70;width:145px">Pet</td><td style="padding:5px 0">${escapeHtml(row.pet_name)} · ${escapeHtml(row.pet_type)}</td></tr><tr><td style="padding:5px 0;color:#866f70">Serviço</td><td style="padding:5px 0">${escapeHtml(row.service_label)}</td></tr><tr><td style="padding:5px 0;color:#866f70">Data e horário</td><td style="padding:5px 0">${date(row.appointment_date)} · ${escapeHtml(times(row))}</td></tr><tr><td style="padding:5px 0;color:#866f70">Valor</td><td style="padding:5px 0">${money(row.total_cents)}</td></tr><tr><td style="padding:5px 0;color:#866f70">Pagamento</td><td style="padding:5px 0">${escapeHtml(row.payment_status || "pending")}</td></tr><tr><td style="padding:5px 0;color:#866f70">Agendamento</td><td style="padding:5px 0">${escapeHtml(row.status)}</td></tr></table><h2 style="font-size:16px;color:#7b334b;margin:24px 0 12px">Endereço do atendimento</h2><table style="width:100%;border-collapse:collapse;font-size:14px">${addressLines(row)}</table>${reminder}${cancellation}${paymentMessage}<div style="margin-top:24px;padding-top:16px;border-top:1px solid #ead8d4;font-size:13px;color:#866f70"><b style="color:#392b2d">Código:</b> ${escapeHtml(row.code)}<br><b style="color:#392b2d">Solicitado em:</b> ${escapeHtml(row.created_at)}</div></div></div></body></html>`;
  return { subject: subjectFor(event, row), html };
}

async function resendRequest(env, path, options = {}) {
  const config = resendConfig(env);
  if (!config.apiKey) throw new Error("RESEND_API_KEY não configurada.");
  const response = await fetch(`https://api.resend.com${path}`, { ...options, headers: { accept: "application/json", "content-type": "application/json", authorization: `Bearer ${config.apiKey}`, "user-agent": "diniz-sitter/1.0", ...(options.headers || {}) } });
  const text = await response.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = {}; }
  if (!response.ok) { const cause = new Error(data?.message || data?.name || `Resend retornou HTTP ${response.status}`); cause.httpStatus = response.status; cause.providerCode = data?.name || null; throw cause; }
  return data;
}

export async function testResendConnection(env) {
  await resendRequest(env, "/domains", { method: "GET" });
  return true;
}

export async function sendTestEmail(env) {
  const config = resendConfig(env);
  const to = await notificationRecipient(env);
  if (!config.from || !to) throw new Error("EMAIL_FROM e o e-mail administrativo não estão configurados.");
  return resendRequest(env, "/emails", { method: "POST", headers: { "Idempotency-Key": `diniz-test-${Date.now()}` }, body: JSON.stringify({ from: config.from, to: [to], subject: "[TESTE] Pet Sitter — integração Resend", html: "<p>Teste explícito da integração de e-mail Diniz Sitter.</p>" }) });
}

export async function processEmailEvent(env, eventId) {
  if (!env.DB) return;
  await ensureEmailSchema(env);
  const event = await env.DB.prepare("SELECT * FROM notification_events WHERE id = ?1 LIMIT 1").bind(eventId).first();
  if (!event || event.channel !== "email" || ["accepted", "delivered"].includes(event.status) || Number(event.attempts || 0) >= 5) return;
  const preference = await env.DB.prepare("SELECT value FROM notification_settings WHERE key = ?1 LIMIT 1").bind(`event_${event.event_type}`).first();
  if (preference?.value === "false") return;
  const config = resendConfig(env);
  const globalSetting = await env.DB.prepare("SELECT value FROM notification_settings WHERE key = 'email_enabled' LIMIT 1").first();
  const recipient = await notificationRecipient(env);
  if (!config.enabled || globalSetting?.value === "false" || !config.apiKey || !config.from || !recipient) return;
  const row = await env.DB.prepare("SELECT * FROM bookings WHERE code = ?1 LIMIT 1").bind(event.booking_code).first();
  if (!row) return;
  // Eventos de pré-reserva precisam sair antes do pagamento; confirmação e reembolso exigem estado pago.
  const alwaysAllowed = ["new_booking", "payment_pending", "payment_failed", "booking_cancelled"].includes(event.event_type);
  const requiresPaid = ["booking_confirmed", "payment_confirmed", "payment_refunded"].includes(event.event_type);
  if (!alwaysAllowed && requiresPaid && row.payment_status !== "paid" && !["refunded", "refund_pending"].includes(row.payment_status)) return;
  const built = buildEmail(event.event_type, row);
  const attemptedAt = now();
  await env.DB.prepare("UPDATE notification_events SET status = 'sending', attempts = attempts + 1, last_attempt_at = ?1, updated_at = ?1, subject = ?2, recipient = ?3 WHERE id = ?4").bind(attemptedAt, built.subject, recipient, eventId).run();
  try {
    const data = await resendRequest(env, "/emails", { method: "POST", headers: { "Idempotency-Key": `diniz-event-${eventId}` }, body: JSON.stringify({ from: config.from, to: [recipient], subject: built.subject, html: built.html, tags: [{ name: "booking_code", value: String(row.code) }, { name: "event_type", value: String(event.event_type) }] }) });
    await env.DB.prepare("UPDATE notification_events SET status = 'accepted', provider_message_id = ?1, last_error = NULL, sent_at = ?2, updated_at = ?2 WHERE id = ?3").bind(data?.id || null, now(), eventId).run();
  } catch (cause) {
    await env.DB.prepare("UPDATE notification_events SET status = 'failed', last_error = ?1, updated_at = ?2 WHERE id = ?3").bind(cause instanceof Error ? cause.message : "Falha no Resend", now(), eventId).run();
  }
}

/**
 * Reprocessa notificações pendentes/falhas antigas (máximo 5 tentativas).
 * Chamado de forma oportunista nas rotas de admin e de pagamento, já que o
 * Cloudflare Pages não tem cron nativo.
 */
export async function retryPendingEmails(env, limit = 5) {
  if (!env.DB) return 0;
  try {
    await ensureEmailSchema(env);
    const stale = new Date(Date.now() - 60000).toISOString();
    const rows = await env.DB.prepare(
      "SELECT id FROM notification_events WHERE channel = 'email' AND status IN ('pending','failed') AND attempts < 5 AND updated_at <= ?1 ORDER BY created_at ASC LIMIT ?2",
    ).bind(stale, limit).all();
    for (const row of rows.results || []) await processEmailEvent(env, row.id);
    return (rows.results || []).length;
  } catch {
    return 0;
  }
}

export async function scheduleEmailEvent(ctx, env, bookingCode, eventType) {
  // E-mail é um efeito colateral: nenhuma falha aqui pode impedir a reserva.
  try {
    if (!env.DB || !EMAIL_EVENTS.includes(eventType)) return;
    await ensureEmailSchema(env);
    const preference = await env.DB.prepare("SELECT value FROM notification_settings WHERE key = ?1 LIMIT 1").bind(`event_${eventType}`).first();
    if (preference?.value === "false") return;
    const createdAt = now();
    const id = crypto.randomUUID();
    await env.DB.prepare("INSERT OR IGNORE INTO notification_events (id, booking_code, event_type, channel, status, created_at, updated_at) VALUES (?1, ?2, ?3, 'email', 'pending', ?4, ?4)").bind(id, bookingCode, eventType, createdAt).run();
    const row = await env.DB.prepare("SELECT id FROM notification_events WHERE booking_code = ?1 AND event_type = ?2 AND channel = 'email' LIMIT 1").bind(bookingCode, eventType).first();
    if (row?.id && ctx?.waitUntil) ctx.waitUntil(processEmailEvent(env, row.id));
  } catch (cause) {
    console.error("scheduleEmailEvent", eventType, cause instanceof Error ? cause.message : cause);
  }
}

/**
 * Lembretes de reembolso pendente para a dona da conta.
 *
 * A InfinitePay não permite estorno pela API, então o dinheiro só volta pelo App/Conta
 * Web. O site não tem cron: esta varredura roda de forma oportunista nas rotas de admin
 * e de pagamento e cria um lembrete único por reserva em 24h e outro em 72h. Se o
 * reembolso for concluído antes, a transação sai de `refund_pending` e nada é enviado.
 */
export async function queueRefundReminders(env, ctx) {
  if (!env?.DB) return 0;
  try {
    await ensureEmailSchema(env);
    const pending = await env.DB.prepare(
      "SELECT booking_code, refund_requested_at FROM payment_transactions WHERE refund_status = 'refund_pending' AND refund_requested_at IS NOT NULL ORDER BY refund_requested_at ASC LIMIT 50",
    ).all();
    let queued = 0;
    const nowMs = Date.now();
    for (const row of pending.results || []) {
      const requested = new Date(row.refund_requested_at).getTime();
      if (!Number.isFinite(requested)) continue;
      const age = nowMs - requested;
      for (const hours of [24, 72]) {
        if (age < hours * 3600000) continue;
        const eventType = `refund_reminder_${hours}h`;
        const id = crypto.randomUUID();
        const createdAt = now();
        const result = await env.DB.prepare(
          "INSERT OR IGNORE INTO notification_events (id, booking_code, event_type, channel, status, created_at, updated_at) VALUES (?1, ?2, ?3, 'email', 'pending', ?4, ?4)",
        ).bind(id, row.booking_code, eventType, createdAt).run();
        if (Number(result?.meta?.changes || 0) === 0) continue;
        queued += 1;
        if (ctx?.waitUntil) ctx.waitUntil(processEmailEvent(env, id));
        else await processEmailEvent(env, id);
      }
    }
    return queued;
  } catch (cause) {
    console.error("queueRefundReminders", cause instanceof Error ? cause.message : cause);
    return 0;
  }
}
