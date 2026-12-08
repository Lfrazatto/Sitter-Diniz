import { error, isAdmin, json, privateSetting, readJson, savePrivateSetting } from "../_lib.js";

function mask(value) {
  const text = String(value || "");
  if (text.length < 5) return text ? "••••" : "";
  return `${text.slice(0, 2)}••••${text.slice(-2)}`;
}

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  const raw = await privateSetting(env, "pix_config");
  let config = {};
  try { config = raw ? JSON.parse(raw) : {}; } catch { config = {}; }
  return json({ pixConfigured: Boolean(config.key), pixKeyMasked: mask(config.key), pixKeyType: config.keyType || "EVP", receiverName: config.receiverName || "MARIANA", city: config.city || "OSASCO" });
}

export async function onRequestPut({ request, env }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  const body = await readJson(request);
  const key = String(body?.pixKey || "").trim();
  const keyType = String(body?.pixKeyType || "EVP").trim().slice(0, 20);
  const receiverName = String(body?.receiverName || "MARIANA").trim().slice(0, 25);
  const city = String(body?.city || "OSASCO").trim().slice(0, 15);
  if (!key || key.length > 100) return error("Informe uma chave PIX válida.");
  if (!receiverName || !city) return error("Informe nome do recebedor e cidade.");
  await savePrivateSetting(env, "pix_config", JSON.stringify({ key, keyType, receiverName, city }));
  return json({ saved: true, pixConfigured: true, pixKeyMasked: mask(key), pixKeyType: keyType, receiverName, city });
}
