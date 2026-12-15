import { error } from "../_lib.js";

/** Entrega fotos do bucket R2 (binding MEDIA). Sem o bucket, responde 404 amigável. */
export async function onRequestGet({ env, params }) {
  const parts = Array.isArray(params.path) ? params.path : [params.path];
  const key = parts.filter(Boolean).join("/");
  if (!key || key.includes("..")) return error("Foto não encontrada.", 404);
  if (!env.MEDIA) return error("Armazenamento de fotos não configurado.", 404);
  const object = await env.MEDIA.get(key);
  if (!object) return error("Foto não encontrada.", 404);
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("cache-control", "public, max-age=31536000, immutable");
  return new Response(object.body, { headers });
}
