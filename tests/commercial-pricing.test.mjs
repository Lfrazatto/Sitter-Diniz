import assert from "node:assert/strict";
import { test } from "node:test";
import { buildEmail } from "../functions/api/_email.js";
import {
  DEFAULT_TRAVEL_FEE_CENTS,
  PACKAGE_PRICES_CENTS,
  calculateStandaloneTotalCents,
  getPackagePriceCents,
  normalizeCommercialPricing,
} from "../shared/commercialPricing.js";

test("preços fixos de pacote correspondem aos valores autorizados e cobrem apenas 2 visitas por dia", () => {
  assert.deepEqual(PACKAGE_PRICES_CENTS.viagem, [68600, 137200, 205800, 274400]);
  assert.deepEqual(PACKAGE_PRICES_CENTS.pos, [75600, 151200, 226800, 302400]);
  assert.deepEqual(PACKAGE_PRICES_CENTS.passeios, [56000, 112000, 168000, 224000]);
  assert.deepEqual(PACKAGE_PRICES_CENTS.fluido, [84000, 168000, 252000, 336000]);
  assert.deepEqual(PACKAGE_PRICES_CENTS.especiais, [63000, 126000, 189000, 252000]);
  assert.equal(getPackagePriceCents("fluido", 2), 168000);
  assert.equal(getPackagePriceCents("banho", 1), null);
  assert.equal(getPackagePriceCents("viagem", 5), null);
});

test("locomoção avulsa é cobrada uma vez por visita, inclusive com vários serviços", () => {
  assert.equal(DEFAULT_TRAVEL_FEE_CENTS, 5000);
  const combinedServices = [
    { id: "viagem", priceCents: 4900 },
    { id: "fluido", priceCents: 6000 },
  ];
  assert.equal(calculateStandaloneTotalCents(combinedServices, 1), 15900);
  assert.equal(calculateStandaloneTotalCents(combinedServices, 2), 31800);
  assert.equal(calculateStandaloneTotalCents([{ priceCents: 4900 }], 2), 19800);
});

test("configuração inválida usa limites seguros e mantém pacotes com locomoção inclusa", () => {
  const normalized = normalizeCommercialPricing({
    travelFeeCents: -1,
    packageTravelIncluded: false,
    packagePricesCents: { viagem: [-1] },
  });
  assert.equal(normalized.travelFeeCents, DEFAULT_TRAVEL_FEE_CENTS);
  assert.deepEqual(normalized.packagePricesCents.viagem, PACKAGE_PRICES_CENTS.viagem);
  assert.equal(normalized.packageTravelIncluded, true);
});

test("cálculo rejeita quantidade, taxa ou preço inválidos", () => {
  assert.throws(() => calculateStandaloneTotalCents([], 1), TypeError);
  assert.throws(() => calculateStandaloneTotalCents([{ priceCents: 4900 }], 0), TypeError);
  assert.throws(() => calculateStandaloneTotalCents([{ priceCents: -1 }], 1), TypeError);
});

test("e-mails de reserva mostram o detalhamento do snapshot avulso sem alterar reservas antigas", () => {
  const row = {
    code: "DS-EMAIL01",
    customer_name: "Ana",
    pet_name: "Luna",
    service_label: "Visita domiciliar",
    appointment_date: "2027-03-10",
    appointment_time: "10:00",
    appointment_times_json: '["10:00","14:00"]',
    total_cents: 19800,
    payment_status: "paid",
    status: "confirmed",
    pricing_json: JSON.stringify({ mode: "avulsa", serviceCentsPerVisit: 4900, travelFeeCentsPerVisit: 5000, visits: 2, totalCents: 19800, travelRoundTrip: true }),
  };
  const tutorEmail = buildEmail("tutor_booking_confirmed", row).html;
  const adminEmail = buildEmail("booking_confirmed", row).html;
  for (const html of [tutorEmail, adminEmail]) {
    assert.match(html, /Serviços \(2 visitas\)/);
    assert.match(html, /Locomoção \(2 visitas ×/);
    assert.match(html, /ida e volta/);
    assert.match(html, /R\$\s*98,00/);
    assert.match(html, /R\$\s*100,00/);
    assert.match(html, /R\$\s*198,00/);
  }
  const legacyEmail = buildEmail("tutor_booking_confirmed", { ...row, pricing_json: null }).html;
  assert.doesNotMatch(legacyEmail, /Locomoção/);
  const invalidEmail = buildEmail("tutor_booking_confirmed", { ...row, pricing_json: "{invalido" }).html;
  assert.doesNotMatch(invalidEmail, /Locomoção/);
});
