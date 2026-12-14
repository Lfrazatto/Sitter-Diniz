import { json } from "../_lib.js";
export async function onRequestGet({ env }) {
  const out = {};
  try {
    const t = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all();
    out.tables = (t.results || []).map((r) => r.name);
    const cols = await env.DB.prepare("PRAGMA table_info(bookings)").all();
    out.bookingColumns = (cols.results || []).map((r) => r.name);
  } catch (e) { out.error = String(e && e.message || e); }
  return json(out);
}
