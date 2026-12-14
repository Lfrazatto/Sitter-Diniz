import { json } from "../_lib.js";
import { ensureEmailSchema } from "../_email.js";

const encoder = new TextEncoder();

function decodeBase64(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function base64(bytes) {
  let output = "";
  for (const byte of bytes) output += String.fromCharCode(byte);
  return btoa(output);
}

async function verifySignature(request, payload, secret) {
  const id = request.headers.get("svix-id") || "";
  const timestamp = request.headers.get("svix-timestamp") || "";
  const signatures = request.headers.get("svix-signature") || "";
  if (!id || !timestamp || !signatures || !secret) return false;
  const timestampNumber = Number(timestamp);
  if (!Number.isFinite(timestampNumber) || Math.abs(Date.now() / 1000 - timestampNumber) > 300) return false;
  const rawSecret = secret.startsWith("whsec_") ? secret.slice(6) : secret;
  const key = await crypto.subtle.importKey("raw", decodeBase64(rawSecret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const signature = base64(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(`${id}.${timestamp}.${payload}`))));
  return signatures.split(" ").some((item) => item.startsWith("v1,") && item.slice(3) === signature);
}

export async function onRequestPost({ request, env }) {
  await ensureEmailSchema(env);
  if (!env.DB || !env.RESEND_WEBHOOK_SECRET) return json({ error: "Webhook Resend não configurado." }, 503);
  const payload = await request.text();
  if (!(await verifySignature(request, payload, String(env.RESEND_WEBHOOK_SECRET).trim()))) return json({ error: "Assinatura do webhook inválida." }, 401);
  let data;
  try { data = JSON.parse(payload); } catch { return json({ error: "Payload inválido." }, 400); }
  const eventId = request.headers.get("svix-id");
  const type = String(data?.type || "");
  const inserted = await env.DB.prepare("INSERT OR IGNORE INTO email_webhook_events (id, event_type, received_at) VALUES (?1, ?2, ?3)").bind(eventId, type, new Date().toISOString()).run();
  if (!inserted.meta?.changes) return json({ ok: true, duplicate: true });
  const emailId = data?.data?.email_id || data?.data?.id || null;
  if (emailId) {
    const status = type === "email.delivered" ? "delivered" : ["email.bounced", "email.failed", "email.delivery_delayed"].includes(type) ? "failed" : null;
    if (status) await env.DB.prepare("UPDATE notification_events SET status = ?1, provider_message_id = ?2, sent_at = CASE WHEN ?1 = 'delivered' THEN COALESCE(sent_at, ?3) ELSE sent_at END, last_error = CASE WHEN ?1 = 'failed' THEN ?4 ELSE last_error END, updated_at = ?3 WHERE channel = 'email' AND provider_message_id = ?2").bind(status, emailId, new Date().toISOString(), type).run();
  }
  return json({ ok: true });
}
