import { configuredServices, json } from "./_lib.js";
import { infinitepayConfig } from "./_infinitepay.js";

export async function onRequestGet({ env }) {
  const services = await configuredServices(env);
  const payment = infinitepayConfig(env);
  return json({
    services: Object.entries(services).map(([id, service]) => ({ id, title: service.title, priceCents: service.priceCents, duration: service.duration })),
    payment: { provider: "infinitepay", configured: payment.configured, checkout: "Pix ou cartão de crédito em até 12x no checkout seguro da InfinitePay" },
  });
}
