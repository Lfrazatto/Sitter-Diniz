import assert from "node:assert/strict";
import { test } from "node:test";
import {
  availabilityForDate,
  dateRange,
  evaluateCapacity,
  isValidISODate,
  isClosedDate,
  slotsForDate,
  validateTimes,
  weekdayOf,
} from "../functions/api/_availability.js";

// 2026-12-20 é domingo; 2026-12-19 é sábado; 2026-12-21 é segunda-feira.
const SUNDAY = "2026-12-20";
const SATURDAY = "2026-12-19";
const MONDAY = "2026-12-21";

test("domingo é identificado e fechado", () => {
  assert.equal(weekdayOf(SUNDAY), 0);
  assert.equal(isClosedDate(SUNDAY), true);
  assert.deepEqual(slotsForDate(SUNDAY), []);
  const day = availabilityForDate(SUNDAY);
  assert.equal(day.closed, true);
  assert.deepEqual(day.slots, []);
  const packageDay = availabilityForDate(SUNDAY, 60, { packageSundays: true });
  assert.equal(packageDay.closed, false);
  assert.deepEqual(packageDay.slots, slotsForDate(SATURDAY, 60));
  assert.equal(packageDay.rules.packageSunday.start, "08:00");
  assert.equal(packageDay.rules.packageSunday.close, "15:00");
  assert.equal(packageDay.rules.packageSunday.enabled, true);
});

test("segunda a sexta começa às 08:00 e a última visita começa às 19:00", () => {
  const slots = slotsForDate(MONDAY);
  assert.equal(slots[0], "08:00");
  assert.equal(slots.at(-1), "19:00");
  assert.ok(!slots.includes("07:00"));
  assert.ok(!slots.includes("07:30"));
  assert.ok(!slots.includes("19:30"));
  assert.ok(slots.includes("11:30"));
  assert.ok(!slots.includes("12:00"));
  assert.ok(slots.includes("14:00"));
  assert.equal(slots.length, 19);
  // Fechamento às 20:00: com visita de 60 min o último início é 19:00; com 30 min, 19:30.
  assert.ok(!slotsForDate(MONDAY, 60).includes("19:30"));
  assert.ok(slotsForDate(MONDAY, 30).includes("19:30"));
});

test("sábado fecha às 15:00: visita de 60 min tem último início às 14:00", () => {
  const slots = slotsForDate(SATURDAY);
  assert.equal(slots[0], "08:00");
  assert.equal(slots.at(-1), "14:00");
  assert.ok(!slots.includes("15:00"), "15:00 + 60 min passaria do fechamento");
  assert.ok(!slots.includes("15:30"));
  assert.ok(!slots.includes("19:00"));
  assert.equal(slots.length, 9);
  // Recalcula quando a duração muda: 30 min termina às 14:30.
  assert.equal(slotsForDate(SATURDAY, 30).at(-1), "14:30");
  assert.equal(slotsForDate(SATURDAY, 120).at(-1), "11:30");
  assert.match(validateTimes(SATURDAY, ["14:30"], 60), /14:00/);
  // Segunda a sexta: fechamento 20:00 menos a duração.
  assert.equal(slotsForDate(MONDAY, 120).at(-1), "18:00");
});

test("validação rejeita domingo, horários fora da faixa e sábado após o fechamento", () => {
  assert.match(validateTimes(SUNDAY, ["10:00"]), /domingo/i);
  assert.match(validateTimes(MONDAY, ["07:00"]), /08:00/);
  assert.match(validateTimes(MONDAY, ["19:30"]), /19:00/);
  assert.match(validateTimes(MONDAY, ["12:30"]), /11:30/);
  assert.match(validateTimes(MONDAY, ["19:30"]), /19:00/);
  assert.match(validateTimes(SATURDAY, ["14:30"]), /14:00/);
  assert.match(validateTimes(SATURDAY, ["15:00"]), /14:00/);
  assert.equal(validateTimes(MONDAY, ["08:00", "11:30", "14:00", "19:00"]), null);
  assert.equal(validateTimes(SATURDAY, ["08:00", "14:00"]), null);
});

test("regras públicas refletem o funcionamento aprovado", () => {
  const { rules } = availabilityForDate(MONDAY);
  assert.deepEqual(rules.closedWeekdays, [0]);
  assert.equal(rules.weekday.start, "08:00");
  assert.equal(rules.weekday.close, "20:00");
  assert.equal(rules.weekday.lastStart, "19:00");
  assert.equal(rules.saturday.lastStart, "19:00");
  assert.equal(availabilityForDate(SATURDAY).rules.saturday.lastStart, "14:00");
  assert.equal(rules.slotMinutes, 30);
});

test("intervalo de disponibilidade valida datas reais e aceita no máximo 31 dias inclusivos", () => {
  assert.equal(isValidISODate("2026-02-29"), false);
  assert.equal(isValidISODate("2028-02-29"), true);
  assert.deepEqual(dateRange("2026-12-21", "2026-12-21"), ["2026-12-21"]);
  assert.equal(dateRange("2026-12-21", "2026-12-20"), null);
  assert.equal(dateRange("2026-12-21", "2027-01-20").length, 31);
  assert.equal(dateRange("2026-12-21", "2027-01-21"), null);
  assert.equal(dateRange("2026-02-30", "2026-03-02"), null);
});

test("capacidade conta visitas não sobrepostas e respeita intervalos já ocupados", () => {
  const slots = slotsForDate(MONDAY, 60);
  const capacity = evaluateCapacity(slots, [{ time: "08:00", duration: 60 }, { time: "14:00", duration: 60 }], 60);
  assert.ok(!capacity.freeStarts.includes("08:30"), "início que cruza a visita das 08:00 não fica livre");
  assert.ok(!capacity.freeStarts.includes("14:30"), "início que cruza a visita das 14:00 não fica livre");
  assert.equal(capacity.visitCapacity, 8);
  const longVisits = evaluateCapacity(slotsForDate(MONDAY, 120), [], 120);
  assert.equal(longVisits.visitCapacity, 5, "capacidade considera intervalos de 120 minutos, não só a quantidade de inícios");
});
