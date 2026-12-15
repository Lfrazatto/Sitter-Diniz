import { json } from "./_lib.js";
import { ensureReviewSchema, publicGalleryItem } from "./_reviews.js";

export async function onRequestGet({ env }) {
  if (!env.DB) return json({ photos: [], database: false });
  await ensureReviewSchema(env);
  const result = await env.DB.prepare("SELECT * FROM gallery WHERE active = 1 ORDER BY sort_order ASC, created_at DESC LIMIT 60").all();
  return json({ photos: (result.results || []).map(publicGalleryItem), database: true });
}
