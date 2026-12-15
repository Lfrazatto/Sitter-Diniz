import { auditLog, error, isAdmin, json, now, readJson } from "./_lib.js";

const LIMIT = 2000;
const ALLOWED = new Set([
  "home.heroTitle", "home.heroSubtitle", "about.heroTitle", "about.heroSubtitle",
  "about.historyIntro", "about.historyStarted", "about.historyAnimals", "about.historyClosing", "about.highlight",
  "about.card1Title", "about.card1Text", "about.card2Title", "about.card2Text", "about.card3Title", "about.card3Text",
  "about.legalNotice", "footer.text", "contact.email", "contact.whatsapp",
]);

async function ensureTable(env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS site_content (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
}

export async function onRequestGet({ env }) {
  if (!env.DB) return json({ content: {} });
  try {
    await ensureTable(env);
    const result = await env.DB.prepare("SELECT key, value FROM site_content LIMIT 100").all();
    const content = {};
    for (const row of result.results || []) if (ALLOWED.has(row.key)) content[row.key] = row.value;
    return json({ content }, 200, { "cache-control": "public, max-age=60" });
  } catch {
    // A página pública sempre tem os textos padrão em código.
    return json({ content: {} });
  }
}

export async function onRequestPut({ request, env }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  if (!env.DB) return error("Banco de dados não configurado.", 503);
  const body = await readJson(request);
  const values = body?.content;
  if (!values || typeof values !== "object") return error("Nenhum texto foi informado.");
  const entries = Object.entries(values);
  for (const [key, raw] of entries) {
    if (!ALLOWED.has(key)) return error(`Campo desconhecido: ${key}.`);
    if (typeof raw !== "string") return error(`Valor inválido em ${key}.`);
    if (raw.length > LIMIT) return error(`O campo "${key}" passa de ${LIMIT} caracteres.`);
    if (key.startsWith("contact.whatsapp") && raw.trim() && !/^55\d{10,11}$/.test(raw.trim())) return error("WhatsApp deve ter só números, começando com 55.");
    if (key.startsWith("contact.email") && raw.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim())) return error("Informe um e-mail válido.");
  }
  await ensureTable(env);
  const stamp = now();
  for (const [key, raw] of entries) {
    const value = raw.trim();
    if (!value) await env.DB.prepare("DELETE FROM site_content WHERE key = ?1").bind(key).run();
    else await env.DB.prepare("INSERT INTO site_content (key, value, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").bind(key, value, stamp).run();
  }
  await auditLog(env, "site_content_saved", null, request);
  return json({ ok: true, saved: entries.length });
}

/** Restaurar padrão: apaga os textos salvos e a página volta aos textos do código. */
export async function onRequestDelete({ request, env }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  if (!env.DB) return error("Banco de dados não configurado.", 503);
  await ensureTable(env);
  await env.DB.prepare("DELETE FROM site_content").run();
  await auditLog(env, "site_content_reset", null, request);
  return json({ ok: true });
}
