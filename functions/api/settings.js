import { configuredServices, json } from "./_lib.js";

export async function onRequestGet({ env }) {
  const services = await configuredServices(env);
  return json({ services: Object.entries(services).map(([id, service]) => ({ id, title: service.title, priceCents: service.priceCents, duration: service.duration })) });
}
