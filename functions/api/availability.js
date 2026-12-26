import { availabilityForDate, dateRange, evaluateCapacity, isClosedDate, isValidISODate, publicHoursText } from "./_availability.js";
import { busyAppointmentsForDateRange, configuredServices, error, expireStaleHolds, json } from "./_lib.js";

function readDuration(url) {
  if (!url.searchParams.has("duration")) return { value: undefined };
  const value = Number(url.searchParams.get("duration"));
  return [30, 60, 90, 120].includes(value) ? { value } : { invalid: true };
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const from = String(url.searchParams.get("from") || "").trim();
  const to = String(url.searchParams.get("to") || "").trim();
  const durationParam = readDuration(url);
  if (durationParam.invalid) return error("A duração informada não é válida.");

  if (from || to) {
    if (!from || !to) return error("Informe as datas inicial e final do intervalo.");
    const days = dateRange(from, to, 31);
    if (!days) return error("Informe um intervalo válido de até 31 dias.");
    const requiredSlots = Number(url.searchParams.get("minFreeSlots") || 1);
    if (!Number.isInteger(requiredSlots) || requiredSlots < 1 || requiredSlots > 6) {
      return error("A quantidade de horários necessária deve ficar entre 1 e 6.");
    }
    const schedule = String(url.searchParams.get("schedule") || "regular");
    if (!['regular', 'package'].includes(schedule)) return error("A modalidade de agenda informada não é válida.");
    const packageSundays = schedule === "package";
    if (!env.DB) return error("Não foi possível consultar a agenda agora. Tente novamente em instantes.", 503);

    await expireStaleHolds(env);
    const services = await configuredServices(env);
    const busyByDate = await busyAppointmentsForDateRange(env, from, to, services);
    const availableDays = days.map((date) => {
      const base = availabilityForDate(date, durationParam.value, { packageSundays });
      const capacity = evaluateCapacity(base.slots, busyByDate.get(date) || [], durationParam.value || 60);
      return {
        date,
        closed: base.closed,
        totalSlots: base.slots.length,
        freeSlots: capacity.freeSlots,
        availableVisits: capacity.visitCapacity,
        available: !base.closed && capacity.visitCapacity >= requiredSlots,
      };
    });

    return json({ from, to, duration: durationParam.value || 60, requiredSlots, schedule, days: availableDays, hoursText: publicHoursText({ packageSundays }), database: true });
  }

  const date = String(url.searchParams.get("date") || "").trim();
  if (!isValidISODate(date)) return error("Informe uma data válida.");
  const base = availabilityForDate(date, durationParam.value);
  if (!env.DB) return error("Não foi possível consultar a agenda agora. Tente novamente em instantes.", 503);

  await expireStaleHolds(env);
  const services = await configuredServices(env);
  const busyByDate = base.closed ? new Map() : await busyAppointmentsForDateRange(env, date, date, services);
  const capacity = evaluateCapacity(base.slots, busyByDate.get(date) || [], durationParam.value || 60);
  const bookedTimes = base.slots.filter((time) => !capacity.freeStarts.includes(time));
  return json({
    ...base,
    closed: isClosedDate(date),
    bookedTimes,
    freeSlots: capacity.freeSlots,
    availableVisits: capacity.visitCapacity,
    hoursText: publicHoursText(),
    database: true,
  });
}
