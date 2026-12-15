import { error, isAdmin, json, now, readJson } from "../_lib.js";
import { adminReview, deletePhoto, ensureReviewSchema, publicGalleryItem, REVIEW_STATUSES, uploadPhoto } from "../_reviews.js";

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  if (!env.DB) return error("Banco não configurado.", 503);
  await ensureReviewSchema(env);
  const url = new URL(request.url);
  const status = String(url.searchParams.get("status") || "").trim();
  const filter = REVIEW_STATUSES.includes(status) ? status : "";
  const reviews = filter
    ? await env.DB.prepare("SELECT * FROM reviews WHERE status = ?1 ORDER BY created_at DESC LIMIT 200").bind(filter).all()
    : await env.DB.prepare("SELECT * FROM reviews ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, created_at DESC LIMIT 200").all();
  const gallery = await env.DB.prepare("SELECT * FROM gallery ORDER BY sort_order ASC, created_at DESC LIMIT 200").all();
  const counts = await env.DB.prepare("SELECT status, COUNT(*) AS total FROM reviews GROUP BY status").all();
  const stats = { pending: 0, approved: 0, rejected: 0, hidden: 0 };
  for (const row of counts.results || []) stats[row.status] = Number(row.total);
  return json({
    reviews: (reviews.results || []).map(adminReview),
    gallery: (gallery.results || []).map(publicGalleryItem),
    stats,
    storage: Boolean(env.MEDIA),
  });
}

export async function onRequestPatch({ request, env }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  if (!env.DB) return error("Banco não configurado.", 503);
  await ensureReviewSchema(env);
  const body = await readJson(request);
  const type = String(body?.type || "review");
  const action = String(body?.action || "");
  const id = String(body?.id || "").trim();
  const at = now();

  if (type === "review") {
    if (!id || !["approve", "reject", "hide", "delete", "pending", "feature", "unfeature", "update"].includes(action)) return error("Ação inválida.");
    const row = await env.DB.prepare("SELECT * FROM reviews WHERE id = ?1 LIMIT 1").bind(id).first();
    if (!row) return error("Avaliação não encontrada.", 404);
    if (action === "delete") {
      await env.DB.prepare("DELETE FROM reviews WHERE id = ?1").bind(id).run();
      await deletePhoto(env, row.photo_key);
      await env.DB.prepare("INSERT INTO admin_audit (id, action, booking_code, created_at) VALUES (?1, 'delete_review', ?2, ?3)").bind(crypto.randomUUID(), row.booking_code || null, at).run();
      return json({ deleted: true, id });
    }
    if (action === "feature" || action === "unfeature") {
      const featured = action === "feature" ? 1 : 0;
      await env.DB.prepare("UPDATE reviews SET featured = ?1 WHERE id = ?2").bind(featured, id).run();
      await env.DB.prepare("INSERT INTO admin_audit (id, action, booking_code, created_at) VALUES (?1, ?2, ?3, ?4)")
        .bind(crypto.randomUUID(), `review_${action}`, row.booking_code || null, at)
        .run();
      return json({ ok: true, id, featured: Boolean(featured) });
    }

    if (action === "update") {
      const message = String(body?.message ?? row.message).trim().slice(0, 800);
      const name = String(body?.name ?? row.customer_name).trim().slice(0, 60);
      const petName = String(body?.petName ?? row.pet_name).trim().slice(0, 40);
      const rating = Math.round(Number(body?.rating ?? row.rating));
      if (message.length < 20) return error("O depoimento precisa de pelo menos 20 caracteres.");
      if (!name || !petName) return error("Informe o nome do tutor e do pet.");
      if (!Number.isFinite(rating) || rating < 1 || rating > 5) return error("A nota deve ficar entre 1 e 5.");
      await env.DB.prepare("UPDATE reviews SET customer_name = ?1, pet_name = ?2, rating = ?3, message = ?4, moderated_at = ?5 WHERE id = ?6")
        .bind(name, petName, rating, message, at, id)
        .run();
      await env.DB.prepare("INSERT INTO admin_audit (id, action, booking_code, created_at) VALUES (?1, 'review_update', ?2, ?3)")
        .bind(crypto.randomUUID(), row.booking_code || null, at)
        .run();
      return json({ ok: true, id });
    }

    const status = { approve: "approved", reject: "rejected", hide: "hidden", pending: "pending" }[action];
    const note = String(body?.note || "").trim().slice(0, 300) || null;
    await env.DB.prepare("UPDATE reviews SET status = ?1, moderation_note = ?2, moderated_at = ?3 WHERE id = ?4").bind(status, note, at, id).run();
    await env.DB.prepare("INSERT INTO admin_audit (id, action, booking_code, created_at) VALUES (?1, ?2, ?3, ?4)")
      .bind(crypto.randomUUID(), `review_${action}`, row.booking_code || null, at)
      .run();
    return json({ ok: true, id, status });
  }

  if (type === "gallery") {
    if (action === "delete") {
      if (!id) return error("Informe a foto.");
      const row = await env.DB.prepare("SELECT * FROM gallery WHERE id = ?1 LIMIT 1").bind(id).first();
      if (!row) return error("Foto não encontrada.", 404);
      await env.DB.prepare("DELETE FROM gallery WHERE id = ?1").bind(id).run();
      await deletePhoto(env, row.image_key);
      return json({ deleted: true, id });
    }

    if (action === "create" || action === "update") {
      let imageUrl = String(body?.imageUrl || "").trim();
      let imageKey = null;
      if (body?.photo) {
        const uploaded = await uploadPhoto(env, body.photo, "gallery");
        if (uploaded.error) return error(uploaded.error);
        imageUrl = uploaded.url;
        imageKey = uploaded.key;
      }
      if (!/^(https?:\/\/|\/)/.test(imageUrl)) return error("Informe a URL da foto (https://...) ou envie um arquivo.");
      const title = String(body?.title || "").trim().slice(0, 80);
      const caption = String(body?.caption || "").trim().slice(0, 200);
      const alt = String(body?.alt || title || "Pet atendido pela Diniz Sitter").trim().slice(0, 160);
      const sortOrder = Math.round(Number(body?.sortOrder) || 0);
      if (action === "create") {
        const galleryId = crypto.randomUUID();
        await env.DB.prepare("INSERT INTO gallery (id, title, caption, image_url, image_key, alt, sort_order, active, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1, ?8)")
          .bind(galleryId, title, caption, imageUrl, imageKey, alt, sortOrder, at)
          .run();
        return json({ ok: true, id: galleryId }, 201);
      }
      if (!id) return error("Informe a foto.");
      await env.DB.prepare("UPDATE gallery SET title = ?1, caption = ?2, image_url = COALESCE(NULLIF(?3, ''), image_url), image_key = COALESCE(?4, image_key), alt = ?5, sort_order = ?6, active = ?7, updated_at = ?8 WHERE id = ?9")
        .bind(title, caption, imageUrl, imageKey, alt, sortOrder, body?.active === false ? 0 : 1, at, id)
        .run();
      return json({ ok: true, id });
    }
  }

  return error("Ação inválida.");
}
