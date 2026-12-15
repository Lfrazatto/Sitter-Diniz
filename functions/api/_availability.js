/**
 * Fonte única das regras de funcionamento da agenda.
 * Usada pelo endpoint público, pela validação de reservas e pelo painel.
 *
 * Domingo fechado; segunda a sexta 08:00–19:00; sábado 08:00–15:00 (último início).
 * Intervalo de almoço: 11:30–14:00 sem novos inícios.
 */
export const AVAILABILITY = {
  timezone: "America/Sao_Paulo",
  utcOffset: "-03:00",
  slotMinutes: 30,
  closedWeekdays: [0],
  weekdayStart: "08:00",
  weekdayEnd: "19:00",
  saturdayStart: "08:00",
  saturdayLastStart: "15:00",
  ranges: [
    { start: "08:00", end: "11:30" },
    { start: "14:00", end: "19:00" },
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

export function dayLimitMinutes(dateISO) {
  const weekday = weekdayOf(dateISO);
  if (weekday === 6) return toMinutes(AVAILABILITY.saturdayLastStart);
  return toMinutes(AVAILABILITY.weekdayEnd);
}

export function isClosedDate(dateISO) {
  return AVAILABILITY.closedWeekdays.includes(weekdayOf(dateISO));
}

export function slotsForDate(dateISO) {
  if (isClosedDate(dateISO)) return [];
  const limit = dayLimitMinutes(dateISO);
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

export function availabilityForDate(dateISO) {
  const closed = isClosedDate(dateISO);
  return {
    date: dateISO,
    closed,
    weekday: weekdayOf(dateISO),
    slots: closed ? [] : slotsForDate(dateISO),
    rules: {
      timezone: AVAILABILITY.timezone,
      closedWeekdays: AVAILABILITY.closedWeekdays,
      weekday: { start: AVAILABILITY.weekdayStart, end: AVAILABILITY.weekdayEnd },
      saturday: { start: AVAILABILITY.saturdayStart, lastStart: AVAILABILITY.saturdayLastStart },
      slotMinutes: AVAILABILITY.slotMinutes,
      ranges: AVAILABILITY.ranges,
    },
  };
}

/** Retorna uma mensagem de erro ou null quando todos os horários são válidos. */
export function validateTimes(dateISO, times) {
  if (isClosedDate(dateISO)) return "Não há atendimento aos domingos. Escolha outro dia.";
  const slots = slotsForDate(dateISO);
  const invalid = times.filter((time) => !slots.includes(time));
  if (!invalid.length) return null;
  const weekday = weekdayOf(dateISO);
  if (weekday === 6) {
    return `Aos sábados o atendimento começa às 08:00 e o último horário de início é 15:00. Ajuste: ${invalid.join(", ")}.`;
  }
  return `Atendemos de segunda a sexta, das 08:00 às 19:00, com intervalo das 11:30 às 14:00. Ajuste: ${invalid.join(", ")}.`;
}

export function publicHoursText() {
  return "Segunda a sexta, das 8h às 19h · Sábado, das 8h às 15h · Domingo fechado";
}
