import { useEffect, useState } from "react";
import type { ServicePrice } from "./catalog";

export type CommercialPricing = { travelFeeCents: number; packagePricesCents: Record<string, number[]>; packageTravelIncluded: true };
export const fallbackCommercialPricing: CommercialPricing = {
  travelFeeCents: 5000,
  packageTravelIncluded: true,
  packagePricesCents: {
    viagem: [68600, 137200, 205800, 274400],
    pos: [75600, 151200, 226800, 302400],
    passeios: [56000, 112000, 168000, 224000],
    fluido: [84000, 168000, 252000, 336000],
    especiais: [63000, 126000, 189000, 252000],
  },
};

/**
 * Valores de segurança iguais aos configurados hoje no painel. Eles aparecem
 * imediatamente na página e são substituídos pelos valores reais de
 * /api/settings assim que a resposta chega — evitando "Consulte" por um instante
 * ou para sempre se a rede falhar.
 */
export const fallbackPrices: ServicePrice[] = [
  { id: "viagem", priceCents: 4900, duration: 60 },
  { id: "pos", priceCents: 5400, duration: 60 },
  { id: "fluido", priceCents: 6000, duration: 30 },
  { id: "banho", priceCents: 4000, duration: 60 },
  { id: "higiene", priceCents: 2500, duration: 60 },
  { id: "passeios", priceCents: 4000, duration: 60 },
  { id: "especiais", priceCents: 4500, duration: 60 },
];

export function useServicePrices() {
  const [prices, setPrices] = useState<ServicePrice[]>(fallbackPrices);

  useEffect(() => {
    let alive = true;
    fetch("/api/settings")
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (!alive || !Array.isArray(data?.services)) return;
        setPrices(data.services);
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, []);

  return prices;
}

export function useCommercialPricing() {
  const [pricing, setPricing] = useState<CommercialPricing>(fallbackCommercialPricing);
  useEffect(() => {
    let alive = true;
    fetch("/api/settings").then(response => response.ok ? response.json() : null).then(data => {
      const value = data?.commercialPricing;
      if (!alive || !value || !Number.isInteger(value.travelFeeCents) || !value.packagePricesCents) return;
      setPricing({ ...fallbackCommercialPricing, ...value, packageTravelIncluded: true });
    }).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  return pricing;
}
