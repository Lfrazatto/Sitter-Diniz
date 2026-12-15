/**
 * Avaliações e galeria de fotos.
 *
 * Regras: todo depoimento nasce pendente e só aparece depois de aprovação manual.
 * Fotos ficam no bucket R2 (binding MEDIA) quando configurado; sem o bucket o
 * depoimento é aceito sem foto, com aviso claro para o tutor.
 */
const schemaReady = new WeakSet();

export async function ensureReviewSchema(env) {
  if (!env?.DB || schemaReady.has(env.DB)) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      booking_code TEXT,
      customer_name TEXT NOT NULL,
      pet_name TEXT NOT NULL,
      service TEXT,
      rating INTEGER NOT NULL,
      message TEXT NOT NULL,
      photo_key TEXT,
      photo_url TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      consent_display INTEGER NOT NULL DEFAULT 0,
      consent_contact INTEGER NOT NULL DEFAULT 0,
      source TEXT NOT NULL DEFAULT 'site',
      moderation_note TEXT,
      created_at TEXT NOT NULL,
      moderated_at TEXT
    )`),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_reviews_status ON reviews(status, created_at)"),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS gallery (
      id TEXT PRIMARY KEY,
      title TEXT,
      caption TEXT,
      image_url TEXT NOT NULL,
      image_key TEXT,
      alt TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT
    )`),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_gallery_active ON gallery(active, sort_order)"),
  ]);
  // Coluna de destaque criada no runtime para bancos que já existiam.
  try {
    await env.DB.prepare("ALTER TABLE reviews ADD COLUMN featured INTEGER NOT NULL DEFAULT 0").run();
  } catch {
    /* coluna já existe */
  }
  schemaReady.add(env.DB);
}

export const REVIEW_STATUSES = ["pending", "approved", "rejected", "hidden"];

export function publicReview(row) {
  return {
    id: row.id,
    name: row.customer_name,
    petName: row.pet_name,
    service: row.service,
    rating: Number(row.rating),
    message: row.message,
    photoUrl: row.photo_url || null,
    featured: Boolean(row.featured),
    createdAt: row.created_at,
  };
}

export function adminReview(row) {
  return {
    ...publicReview(row),
    bookingCode: row.booking_code || null,
    status: row.status,
    consentDisplay: Boolean(row.consent_display),
    consentContact: Boolean(row.consent_contact),
    source: row.source,
    moderationNote: row.moderation_note || null,
    moderatedAt: row.moderated_at || null,
  };
}

export function publicGalleryItem(row) {
  return {
    id: row.id,
    title: row.title || "",
    caption: row.caption || "",
    imageUrl: row.image_url,
    alt: row.alt || row.title || "Pet atendido pela Diniz Sitter",
    sortOrder: Number(row.sort_order) || 0,
  };
}

const IMAGE_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

/** Valida uma foto em base64 e devolve { bytes, ext, contentType } ou { error }. */
export function parsePhoto(dataUrl) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || "").trim());
  if (!match) return { error: "Envie uma foto em JPG, PNG ou WebP." };
  const contentType = match[1];
  const bytes = Uint8Array.from(atob(match[2]), (char) => char.charCodeAt(0));
  if (!bytes.length) return { error: "A foto enviada está vazia." };
  if (bytes.length > MAX_PHOTO_BYTES) return { error: "A foto deve ter no máximo 2 MB." };
  return { bytes, ext: IMAGE_TYPES[contentType], contentType };
}

/** Sobe a foto no R2. Devolve { key } ou { error } quando o bucket não existe. */
export async function uploadPhoto(env, photo, prefix = "reviews") {
  if (!env?.MEDIA) return { error: "O envio de fotos está temporariamente indisponível. Você pode publicar o depoimento sem foto." };
  const parsed = parsePhoto(photo);
  if (parsed.error) return parsed;
  const key = `${prefix}/${crypto.randomUUID()}.${parsed.ext}`;
  await env.MEDIA.put(key, parsed.bytes, { httpMetadata: { contentType: parsed.contentType, cacheControl: "public, max-age=31536000, immutable" } });
  return { key, url: `/api/media/${key}` };
}

export async function deletePhoto(env, key) {
  if (!env?.MEDIA || !key) return;
  try { await env.MEDIA.delete(key); } catch { /* foto já removida */ }
}

export function validateReview(body, serviceTitles) {
  const name = String(body?.name || "").trim();
  const petName = String(body?.petName || "").trim();
  const service = String(body?.service || "").trim();
  const message = String(body?.message || "").trim();
  const rating = Math.round(Number(body?.rating));
  if (name.length < 2 || name.length > 60) return "Informe seu nome (entre 2 e 60 caracteres).";
  if (petName.length < 1 || petName.length > 40) return "Informe o nome do seu pet.";
  if (!serviceTitles.includes(service)) return "Escolha um dos serviços atendidos.";
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return "Escolha uma nota de 1 a 5 estrelas.";
  if (message.length < 20) return "Conte um pouco mais sobre a experiência (mínimo de 20 caracteres).";
  if (message.length > 800) return "O depoimento pode ter até 800 caracteres.";
  if (body?.consentDisplay !== true) return "Precisamos da sua autorização para publicar o depoimento.";
  return null;
}
