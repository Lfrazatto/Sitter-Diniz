export const DEFAULT_TRAVEL_FEE_CENTS = 5000;

export const PACKAGE_PRICES_CENTS = Object.freeze({
  viagem: Object.freeze([68600, 137200, 205800, 274400]),
  pos: Object.freeze([75600, 151200, 226800, 302400]),
  passeios: Object.freeze([56000, 112000, 168000, 224000]),
  fluido: Object.freeze([84000, 168000, 252000, 336000]),
  especiais: Object.freeze([63000, 126000, 189000, 252000]),
});

export const PACKAGE_SERVICE_LABELS = Object.freeze({
  viagem: "Visita domiciliar",
  pos: "Cuidados pós-operatórios",
  passeios: "Passeios e atividades",
  fluido: "Fluidoterapia",
  especiais: "Cuidados especiais",
});

export function getPackagePriceCents(serviceId, weeks, configured = PACKAGE_PRICES_CENTS) {
  const week = Number(weeks);
  if (!Number.isInteger(week) || week < 1 || week > 4) return null;
  const values = configured?.[String(serviceId)];
  const cents = Array.isArray(values) ? Number(values[week - 1]) : NaN;
  return Number.isInteger(cents) && cents >= 0 ? cents : null;
}

// A locomoção é cobrada uma única vez por visita, mesmo quando vários serviços
// são combinados naquele horário.
export function calculateStandaloneTotalCents(services, visitCount, travelFeeCents = DEFAULT_TRAVEL_FEE_CENTS) {
  const count = Number(visitCount);
  const travel = Number(travelFeeCents);
  if (!Array.isArray(services) || !services.length || !Number.isInteger(count) || count < 1 || !Number.isInteger(travel) || travel < 0) {
    throw new TypeError("Serviços, quantidade de visitas e taxa de locomoção inválidos.");
  }
  const serviceCents = services.reduce((sum, service) => {
    const cents = Number(service?.priceCents);
    if (!Number.isInteger(cents) || cents < 0) throw new TypeError("Preço de serviço inválido.");
    return sum + cents;
  }, 0);
  return (serviceCents + travel) * count;
}

export function normalizeCommercialPricing(input) {
  const source = input && typeof input === "object" ? input : {};
  const travelFeeCents = Number(source.travelFeeCents);
  const packages = {};
  for (const [id, defaults] of Object.entries(PACKAGE_PRICES_CENTS)) {
    const candidate = source.packagePricesCents?.[id];
    packages[id] = defaults.map((fallback, index) => {
      const value = Number(Array.isArray(candidate) ? candidate[index] : fallback);
      return Number.isInteger(value) && value >= 0 && value <= 100000000 ? value : fallback;
    });
  }
  return {
    travelFeeCents: Number.isInteger(travelFeeCents) && travelFeeCents >= 0 && travelFeeCents <= 1000000 ? travelFeeCents : DEFAULT_TRAVEL_FEE_CENTS,
    packagePricesCents: packages,
    packageTravelIncluded: true,
  };
}
