import { availabilityForDate, isClosedDate, publicHoursText } from "./_availability.js";
import { busyTimesForDate, error, expireStaleHolds, json } from "./_lib.js";

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const date = String(url.searchParams.get("date") || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return error("Informe uma data válida.");
  if (Number.isNaN(new Date(`${date}T12:00:00-03:00`).getTime())) return error("Informe uma data válida.");

  const durationParam = Number(url.searchParams.get("duration"));
  const duration = [30, 60, 90, 120].includes(durationParam) ? durationParam : undefined;
  const base = availabilityForDate(date, duration);
  if (!env.DB) {
    // Sem banco a agenda ainda informa as regras; nenhum horário aparece ocupado.
    return json({ ...base, bookedTimes: [], freeSlots: base.slots.length, hoursText: publicHoursText(), database: false });
  }

  await expireStaleHolds(env);
  const busy = base.closed ? new Set() : await busyTimesForDate(env, date);
  const bookedTimes = [...busy].sort();
  return json({
    ...base,
    closed: isClosedDate(date),
    bookedTimes,
    freeSlots: base.slots.filter((time) => !busy.has(time)).length,
    hoursText: publicHoursText(),
    database: true,
  });
}
