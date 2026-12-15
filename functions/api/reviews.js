import { clientIp, configuredServices, error, json, now, rateLimit, readJson } from "./_lib.js";
import { ensureReviewSchema, publicReview, uploadPhoto, validateReview } from "./_reviews.js";

export async function onRequestGet({ env }) {
  // Sem o bucket R2 (binding MEDIA) o formulário esconde o campo de foto.
  const photoUpload = Boolean(env.MEDIA);
  if (!env.DB) return json({ reviews: [], photoUpload, database: false });
  await ensureReviewSchema(env);
  const result = await env.DB.prepare("SELECT * FROM reviews WHERE status = 'approved' ORDER BY featured DESC, created_at DESC LIMIT 60").all();
  return json({ reviews: (result.results || []).map(publicReview), photoUpload, database: true });
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return error("O envio de avaliações ainda não está disponível.", 503);
  const ip = clientIp(request) || "unknown";
  const limit = await rateLimit(env, `review:${ip}`, { limit: 3, windowMs: 60 * 60 * 1000, blockMs: 30 * 60 * 1000 });
  if (!limit.allowed) return json({ error: "Você já enviou algumas avaliações. Aguarde um pouco antes de enviar outra." }, 429, { "retry-after": String(limit.retryAfter || 1800) });

  const body = await readJson(request);
  // Campo invisível: robôs costumam preenchê-lo. Respondemos sucesso sem gravar nada.
  if (String(body?.website || "").trim()) return json({ ok: true, message: "Recebemos seu depoimento. Ele será publicado após aprovação." });

  await ensureReviewSchema(env);
  const services = await configuredServices(env);
  const titles = Object.values(services).map((service) => service.title);
  const problem = validateReview(body, titles);
  if (problem) return error(problem);

  let photoKey = null;
  let photoUrl = null;
  let photoWarning = "";
  if (body?.photo) {
    const uploaded = await uploadPhoto(env, body.photo, "reviews");
    if (uploaded.error) photoWarning = uploaded.error;
    else { photoKey = uploaded.key; photoUrl = uploaded.url; }
  }

  const createdAt = now();
  const id = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO reviews (id, booking_code, customer_name, pet_name, service, rating, message, photo_key, photo_url, status, consent_display, consent_contact, source, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 'pending', 1, ?10, 'site', ?11)`,
  )
    .bind(
      id,
      String(body?.bookingCode || "").trim().toUpperCase().slice(0, 12) || null,
      String(body.name).trim().slice(0, 60),
      String(body.petName).trim().slice(0, 40),
      String(body.service).trim(),
      Math.round(Number(body.rating)),
      String(body.message).trim().slice(0, 800),
      photoKey,
      photoUrl,
      body?.consentContact === true ? 1 : 0,
      createdAt,
    )
    .run();

  return json({
    ok: true,
    message: "Obrigada por compartilhar! Seu depoimento será publicado depois da aprovação da Mariana.",
    photoWarning,
  }, 201);
}
