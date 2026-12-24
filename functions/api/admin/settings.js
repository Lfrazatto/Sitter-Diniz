import { ARCHIVED_SERVICES, SERVICE_CATALOG, configuredCommercialPricing, configuredServiceCatalog, effectiveServiceCatalog, encryptText, error, isAdmin, json, now, privateSetting, readJson, validatePixKey } from "../_lib.js";
import { infinitepayConfig } from "../_infinitepay.js";
import { PACKAGE_PRICES_CENTS, normalizeCommercialPricing } from "../../../shared/commercialPricing.js";

function mask(value) {
  const text = String(value || "");
  if (text.length < 5) return text ? "••••" : "";
  return `${text.slice(0, 2)}••••${text.slice(-2)}`;
}

async function saveSettingsBatch(env, entries) {
  const timestamp = now();
  const statements = await Promise.all(entries.map(async ([key, value]) => {
    const encrypted = await encryptText(JSON.stringify(value), env.DATA_ENCRYPTION_KEY);
    return env.DB.prepare("INSERT INTO private_settings (key, encrypted_value, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(key) DO UPDATE SET encrypted_value = excluded.encrypted_value, updated_at = excluded.updated_at")
      .bind(key, encrypted, timestamp);
  }));
  await env.DB.batch(statements);
}

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  const raw = await privateSetting(env, "pix_config");
  let config = {};
  try { config = raw ? JSON.parse(raw) : {}; } catch { config = {}; }
  const commercialPricing = await configuredCommercialPricing(env);
  const services = await effectiveServiceCatalog(env);
  const gateway = infinitepayConfig(env);
  return json({ pixConfigured: Boolean(config.key && config.confirmedAt), pixKeyMasked: mask(config.key), pixKeyType: config.keyType || "EVP", receiverName: config.receiverName || "MARIANA", city: config.city || "OSASCO", pixConfirmedAt: config.confirmedAt || null, services, commercialPricing, gateway: { provider: "infinitepay", configured: gateway.configured, handleConfigured: gateway.handleConfigured, apiKeyConfigured: gateway.apiKeyConfigured, optionsEnabled: gateway.optionsEnabled, environment: "production", webhookConfigured: Boolean(gateway.siteUrl) } });
}

export async function onRequestPut({ request, env }) {
  if (!(await isAdmin(request, env))) return error("Não autorizado.", 401);
  const body = await readJson(request);
  if (!body || typeof body !== "object" || Array.isArray(body)) return error("Dados de configuração inválidos.");
  const hasPixUpdate = Object.hasOwn(body, "pixKey");
  const hasServicesField = Object.hasOwn(body, "services");
  const hasServicesUpdate = hasServicesField && Array.isArray(body.services);
  const hasCommercialPricingField = Object.hasOwn(body, "commercialPricing");
  const hasCommercialPricingUpdate = hasCommercialPricingField && Boolean(body.commercialPricing && typeof body.commercialPricing === "object" && !Array.isArray(body.commercialPricing));
  if (hasServicesField && !hasServicesUpdate) return error("A lista de serviços informada é inválida.");
  if (hasCommercialPricingField && !hasCommercialPricingUpdate) return error("A configuração de taxa e pacotes informada é inválida.");
  if (!hasPixUpdate && !hasServicesUpdate && !hasCommercialPricingUpdate) return error("Nenhuma configuração foi informada.");

  let pixConfig;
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
    pixConfig = { key, keyType, receiverName, city, confirmedAt };
    pixResult = { pixConfigured: true, pixKeyMasked: mask(key), pixKeyType: keyType, receiverName, city, pixConfirmedAt: confirmedAt };
  }

  let services;
  if (hasServicesUpdate) {
    if (body.services.length < SERVICE_CATALOG.length || body.services.length > 30) return error("O catálogo deve manter os serviços existentes e ter no máximo 30 opções.");
    const currentCatalog = await configuredServiceCatalog(env);
    const currentIds = new Set(currentCatalog.map((service) => service.id));
    const receivedIds = new Set();
    services = body.services.map((item) => {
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
  }

  let commercialPricing;
  if (hasCommercialPricingUpdate) {
    const input = body.commercialPricing;
    const fee = Number(input.travelFeeCents);
    const packages = input.packagePricesCents;
    if (!Number.isInteger(fee) || fee < 0 || fee > 1000000) return error("A taxa de locomoção deve estar entre R$ 0,00 e R$ 10.000,00.");
    if (!packages || typeof packages !== "object" || Array.isArray(packages) || Object.keys(packages).some((id) => !Object.hasOwn(PACKAGE_PRICES_CENTS, id))) return error("Banho simples não possui pacote; informe somente os cinco serviços autorizados.");
    for (const [id, defaults] of Object.entries(PACKAGE_PRICES_CENTS)) {
      const values = packages[id];
      if (!Array.isArray(values) || values.length !== defaults.length || values.some((value) => !Number.isInteger(Number(value)) || Number(value) < 0 || Number(value) > 100000000)) {
        return error("Informe os preços dos cinco pacotes em todos os quatro períodos. Banho simples não possui pacote.");
      }
    }
    commercialPricing = normalizeCommercialPricing({ travelFeeCents: fee, packagePricesCents: packages });
  }

  const settingsEntries = [];
  if (pixConfig) settingsEntries.push(["pix_config", pixConfig]);
  if (hasServicesUpdate || hasCommercialPricingUpdate) {
    services ||= await effectiveServiceCatalog(env);
    commercialPricing ||= await configuredCommercialPricing(env);
    settingsEntries.push(["service_catalog", services], ["commercial_pricing", commercialPricing]);
    pixResult.services = services;
    pixResult.commercialPricing = commercialPricing;
  }
  if (settingsEntries.length) await saveSettingsBatch(env, settingsEntries);

  if (!pixResult.services) pixResult.services = await effectiveServiceCatalog(env);
  if (!pixResult.commercialPricing) pixResult.commercialPricing = await configuredCommercialPricing(env);
  return json({ saved: true, ...pixResult });
}
