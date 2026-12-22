import { ARCHIVED_SERVICES, SERVICE_CATALOG, configuredServiceCatalog, error, isAdmin, json, now, privateSetting, readJson, savePrivateSetting, validatePixKey } from "../_lib.js";
import { infinitepayConfig } from "../_infinitepay.js";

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
  const services = await configuredServiceCatalog(env);
  const gateway = infinitepayConfig(env);
  return json({ pixConfigured: Boolean(config.key && config.confirmedAt), pixKeyMasked: mask(config.key), pixKeyType: config.keyType || "EVP", receiverName: config.receiverName || "MARIANA", city: config.city || "OSASCO", pixConfirmedAt: config.confirmedAt || null, services, gateway: { provider: "infinitepay", configured: gateway.configured, handleConfigured: gateway.handleConfigured, apiKeyConfigured: gateway.apiKeyConfigured, optionsEnabled: gateway.optionsEnabled, environment: "production", webhookConfigured: Boolean(gateway.siteUrl) } });
}

export async function onRequestPut({ request, env }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  const body = await readJson(request);
  const hasPixUpdate = body && Object.prototype.hasOwnProperty.call(body, "pixKey");
  const hasServicesUpdate = Array.isArray(body?.services);
  if (!hasPixUpdate && !hasServicesUpdate) return error("Nenhuma configuração foi informada.");
  let pixResult = {};
  if (hasPixUpdate) {
    const keyType = String(body?.pixKeyType || "EVP").trim().slice(0, 20).toUpperCase();
    let key = String(body?.pixKey || "").trim();
    if (["CPF", "CNPJ"].includes(keyType)) key = key.replace(/\D/g, "");
    if (keyType === "TELEFONE") key = key.replace(/[ ()-]/g, "");
    const receiverName = String(body?.receiverName || "MARIANA").trim().slice(0, 25);
    const city = String(body?.city || "OSASCO").trim().slice(0, 15);
    if (!validatePixKey(key, keyType)) return error("Informe uma chave Pix válida para o tipo selecionado.");
    if (body?.confirmOwnership !== true) return error("Confirme que a chave Pix pertence à proprietária e à conta do Banco Inter.");
  if (!receiverName || !city) return error("Informe nome do recebedor e cidade.");
  const confirmedAt = now();
  await savePrivateSetting(env, "pix_config", JSON.stringify({ key, keyType, receiverName, city, confirmedAt }));
    pixResult = { pixConfigured: true, pixKeyMasked: mask(key), pixKeyType: keyType, receiverName, city, pixConfirmedAt: confirmedAt };
  }
  if (hasServicesUpdate) {
    if (body.services.length < SERVICE_CATALOG.length || body.services.length > 30) return error("O catálogo deve manter os serviços existentes e ter no máximo 30 opções.");
    const currentCatalog = await configuredServiceCatalog(env);
    const currentIds = new Set(currentCatalog.map((service) => service.id));
    const receivedIds = new Set();
    const services = body.services.map((item) => {
      if (!item || typeof item !== "object") return null;
      const id = String(item.id || "");
      const base = SERVICE_CATALOG.find((service) => service.id === id);
      const title = base ? base.title : String(item.title || "").trim();
      const priceCents = Number(item.priceCents);
      const duration = Number(item.duration);
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || ARCHIVED_SERVICES.has(id) || receivedIds.has(id)) return null;
      if (!title || title.length > 80 || /[\u0000-\u001f]/.test(title) || !Number.isInteger(priceCents) || priceCents < 0 || priceCents > 1000000 || ![30, 60, 90, 120].includes(duration) || typeof item.active !== "boolean") return null;
      receivedIds.add(id);
      return { id, title, priceCents, duration, active: item.active };
    });
    if (services.some((service) => !service) || [...currentIds].some((id) => !receivedIds.has(id))) {
      return error("Confira nomes, preços, duração e disponibilidade. Serviços antigos não podem ser excluídos; use Arquivar para removê-los do agendamento.");
    }
    if (!services.some((service) => service.active)) return error("Mantenha pelo menos um serviço ativo para permitir novos agendamentos.");
    await savePrivateSetting(env, "service_catalog", JSON.stringify(services));
    pixResult.services = services;
  }
  if (!pixResult.services) pixResult.services = await configuredServiceCatalog(env);
  return json({ saved: true, ...pixResult });
}
