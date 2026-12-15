import { useEffect, useState } from "react";
import type { ServicePrice } from "./catalog";

/**
 * Valores de segurança iguais aos configurados hoje no painel. Eles aparecem
 * imediatamente na página e são substituídos pelos valores reais de
 * /api/settings assim que a resposta chega — evitando "Consulte" por um instante
 * ou para sempre se a rede falhar.
 */
export const fallbackPrices: ServicePrice[] = [
  { id: "viagem", priceCents: 4900, duration: 60 },
  { id: "pos", priceCents: 5400, duration: 60 },
  { id: "fluido", priceCents: 3000, duration: 60 },
  { id: "banho", priceCents: 4000, duration: 60 },
  { id: "alimentacao", priceCents: 4000, duration: 60 },
  { id: "higiene", priceCents: 4000, duration: 60 },
  { id: "passeios", priceCents: 3500, duration: 60 },
  { id: "especiais", priceCents: 4500, duration: 60 },
];

export function useServicePrices() {
  const [prices, setPrices] = useState<ServicePrice[]>(fallbackPrices);

  useEffect(() => {
    let alive = true;
    fetch("/api/settings")
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (!alive || !Array.isArray(data?.services) || !data.services.length) return;
        setPrices(data.services);
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, []);

  return prices;
}
