import { configuredCommercialPricing, configuredServices, json } from "./_lib.js";
import { infinitepayConfig } from "./_infinitepay.js";
import { slotSummary } from "./_availability.js";

export async function onRequestGet({ env }) {
  const commercialPricing = await configuredCommercialPricing(env);
  const services = await configuredServices(env);
  const payment = infinitepayConfig(env);
  return json({
    services: Object.entries(services).map(([id, service]) => ({ id, title: service.title, priceCents: service.priceCents, duration: service.duration })),
    commercialPricing,
    payment: { provider: "infinitepay", configured: payment.configured, checkout: "Pix ou cartão de crédito em até 12x no checkout seguro da InfinitePay" },
    // Público por natureza (aparece no HTML do GA). Vazio = analytics desligado.
    schedule: slotSummary(),
    analytics: { measurementId: /^G-[A-Z0-9]{6,20}$/.test(String(env.GA_MEASUREMENT_ID || "")) ? env.GA_MEASUREMENT_ID : "" },
  });
}
