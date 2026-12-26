/**
 * Fonte única das regras de funcionamento da agenda.
 * Usada pelo endpoint público, pela validação de reservas e pelo painel.
 *
 * Domingo fechado; segunda a sexta 08:00–20:00; sábado 08:00–15:00 (último início).
 * Intervalo de almoço: 11:30–14:00 sem novos inícios.
 *
 * O último início de visita é calculado como fechamento menos a duração da
 * visita: com 60 minutos, segunda a sexta o último início é 19:00. Se a duração
 * mudar no painel, o cálculo acompanha sozinho.
 */
export const AVAILABILITY = {
  timezone: "America/Sao_Paulo",
  utcOffset: "-03:00",
  slotMinutes: 30,
  closedWeekdays: [0],
  weekdayStart: "08:00",
  weekdayClose: "20:00",
  saturdayStart: "08:00",
  saturdayLastStart: "15:00",
  saturdayClose: "15:00",
  defaultDurationMinutes: 60,
  ranges: [
    { start: "08:00", end: "11:30" },
    { start: "14:00", end: "20:00" },
  ],
};

const toMinutes = (value) => {
  const [hours, minutes] = String(value).split(":").map(Number);
  return hours * 60 + minutes;
};

const toTime = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export function weekdayOf(dateISO) {
  // Meio-dia em São Paulo cai no mesmo dia em UTC, evitando virada por fuso.
  return new Date(`${dateISO}T12:00:00${AVAILABILITY.utcOffset}`).getUTCDay();
}

export function isValidISODate(dateISO) {
  const value = String(dateISO || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Gera intervalo inclusivo e limitado para não permitir consultas sem limite. */
export function dateRange(from, to, maxDays = 31) {
  if (!isValidISODate(from) || !isValidISODate(to)) return null;
  const start = new Date(`${from}T00:00:00.000Z`);
  const end = new Date(`${to}T00:00:00.000Z`);
  const count = Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
  if (count < 1 || count > maxDays) return null;
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() + index);
    return date.toISOString().slice(0, 10);
  });
}

/** Último horário de início aceito no dia, considerando a duração da visita. */
export function dayLimitMinutes(dateISO, durationMinutes = AVAILABILITY.defaultDurationMinutes, { packageSundays = false } = {}) {
  const duration = Math.max(30, Math.round(Number(durationMinutes) || AVAILABILITY.defaultDurationMinutes));
  const weekday = weekdayOf(dateISO);
  if (weekday === 6 || (weekday === 0 && packageSundays)) return Math.min(toMinutes(AVAILABILITY.saturdayLastStart), toMinutes(AVAILABILITY.saturdayClose) - duration);
  return Math.min(toMinutes(AVAILABILITY.weekdayClose) - duration, toMinutes(AVAILABILITY.weekdayClose) - AVAILABILITY.slotMinutes);
}

export function isClosedDate(dateISO) {
  return AVAILABILITY.closedWeekdays.includes(weekdayOf(dateISO));
}

export function slotsForDate(dateISO, durationMinutes, { packageSundays = false } = {}) {
  const packageSunday = weekdayOf(dateISO) === 0 && packageSundays;
  if (isClosedDate(dateISO) && !packageSunday) return [];
  const limit = dayLimitMinutes(dateISO, durationMinutes, { packageSundays });
  const slots = [];
  for (const range of AVAILABILITY.ranges) {
    const start = toMinutes(range.start);
    const end = Math.min(toMinutes(range.end), limit);
    for (let minutes = start; minutes <= end; minutes += AVAILABILITY.slotMinutes) {
      slots.push(toTime(minutes));
    }
  }
  return slots;
}

export function evaluateCapacity(slots, busyAppointments = [], durationMinutes = AVAILABILITY.defaultDurationMinutes) {
  const duration = Math.max(30, Math.round(Number(durationMinutes) || AVAILABILITY.defaultDurationMinutes));
  const toNumber = (time) => toMinutes(time);
  const freeStarts = slots.filter((time) => !busyAppointments.some((busy) => {
    const start = toNumber(time);
    const busyStart = toNumber(busy.time);
    const busyDuration = Math.max(30, Math.round(Number(busy.duration) || 120));
    return start < busyStart + busyDuration && busyStart < start + duration;
  }));
  let visitCapacity = 0;
  let nextAvailableStart = -Infinity;
  for (const time of freeStarts) {
    const start = toNumber(time);
    if (start < nextAvailableStart) continue;
    visitCapacity += 1;
    nextAvailableStart = start + duration;
  }
  return { freeStarts, freeSlots: freeStarts.length, visitCapacity };
}

export function availabilityForDate(dateISO, durationMinutes, { packageSundays = false } = {}) {
  const packageSunday = weekdayOf(dateISO) === 0 && packageSundays;
  const closed = isClosedDate(dateISO) && !packageSunday;
  const slots = closed ? [] : slotsForDate(dateISO, durationMinutes, { packageSundays });
  return {
    date: dateISO,
    closed,
    weekday: weekdayOf(dateISO),
    slots,
    rules: {
      timezone: AVAILABILITY.timezone,
      closedWeekdays: AVAILABILITY.closedWeekdays,
      weekday: { start: AVAILABILITY.weekdayStart, close: AVAILABILITY.weekdayClose, lastStart: toTime(dayLimitMinutes(dateISO, durationMinutes, { packageSundays })) },
      saturday: { start: AVAILABILITY.saturdayStart, close: AVAILABILITY.saturdayClose, lastStart: toTime(dayLimitMinutes(dateISO, durationMinutes, { packageSundays })) },
      packageSunday: { start: AVAILABILITY.saturdayStart, close: AVAILABILITY.saturdayClose, enabled: true },
      slotMinutes: AVAILABILITY.slotMinutes,
      ranges: AVAILABILITY.ranges,
    },
  };
}

/** Retorna uma mensagem de erro ou null quando todos os horários são válidos. */
export function validateTimes(dateISO, times, durationMinutes) {
  if (isClosedDate(dateISO)) return "Não há atendimento aos domingos. Escolha outro dia.";
  const slots = slotsForDate(dateISO, durationMinutes);
  const invalid = times.filter((time) => !slots.includes(time));
  if (!invalid.length) return null;
  const weekday = weekdayOf(dateISO);
  if (weekday === 6) {
    const lastStart = toTime(dayLimitMinutes(dateISO, durationMinutes));
    return `Aos sábados o atendimento começa às 08:00, fecha às 15:00 e o último horário de início é ${lastStart}. Ajuste: ${invalid.join(", ")}.`;
  }
  const lastStart = toTime(dayLimitMinutes(dateISO, durationMinutes));
  return `Atendemos de segunda a sexta, das 08:00 às 20:00, com intervalo das 11:30 às 14:00 e último início às ${lastStart}. Ajuste: ${invalid.join(", ")}.`;
}

export function publicHoursText({ packageSundays = false } = {}) {
  if (packageSundays) return "Segunda a sexta, das 8h às 20h · Sábado e domingo para pacotes, das 8h às 15h · Avulsos fechados aos domingos";
  return "Segunda a sexta, das 8h às 20h · Sábado, das 8h às 15h · Avulsos fechados aos domingos; pacotes podem incluir domingos das 8h às 15h, conforme disponibilidade";
}

/** Quantidade de horários de um dia típico, usada nas métricas do site. */
export function slotSummary() {
  return {
    weekdaySlots: slotsForDate("2026-01-05").length,
    saturdaySlots: slotsForDate("2026-01-10").length,
    hoursText: publicHoursText(),
    weekdayClose: AVAILABILITY.weekdayClose,
  };
}
