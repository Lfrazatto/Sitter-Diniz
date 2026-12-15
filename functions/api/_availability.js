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

/** Último horário de início aceito no dia, considerando a duração da visita. */
export function dayLimitMinutes(dateISO, durationMinutes = AVAILABILITY.defaultDurationMinutes) {
  const duration = Math.max(30, Math.round(Number(durationMinutes) || AVAILABILITY.defaultDurationMinutes));
  const weekday = weekdayOf(dateISO);
  if (weekday === 6) return Math.min(toMinutes(AVAILABILITY.saturdayLastStart), toMinutes(AVAILABILITY.saturdayClose) - duration);
  return Math.min(toMinutes(AVAILABILITY.weekdayClose) - duration, toMinutes(AVAILABILITY.weekdayClose) - AVAILABILITY.slotMinutes);
}

export function isClosedDate(dateISO) {
  return AVAILABILITY.closedWeekdays.includes(weekdayOf(dateISO));
}

export function slotsForDate(dateISO, durationMinutes) {
  if (isClosedDate(dateISO)) return [];
  const limit = dayLimitMinutes(dateISO, durationMinutes);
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

export function availabilityForDate(dateISO, durationMinutes) {
  const closed = isClosedDate(dateISO);
  const slots = closed ? [] : slotsForDate(dateISO, durationMinutes);
  return {
    date: dateISO,
    closed,
    weekday: weekdayOf(dateISO),
    slots,
    rules: {
      timezone: AVAILABILITY.timezone,
      closedWeekdays: AVAILABILITY.closedWeekdays,
      weekday: { start: AVAILABILITY.weekdayStart, close: AVAILABILITY.weekdayClose, lastStart: toTime(dayLimitMinutes(dateISO, durationMinutes)) },
      saturday: { start: AVAILABILITY.saturdayStart, lastStart: toTime(dayLimitMinutes(dateISO, durationMinutes)) },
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

export function publicHoursText() {
  return "Segunda a sexta, das 8h às 20h · Sábado, das 8h às 15h · Domingo fechado";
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
