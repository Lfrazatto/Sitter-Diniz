import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { capitalize, parseISODate, slotsForDate, toISODate, todayISO, fetchAvailabilityRange, type AvailabilityDay } from "@/lib/booking";

type Props = { value: string; min: string; max: string; duration?: number; requiredSlots?: number; onChange: (date: string) => void };
type RequestState = "loading" | "ready" | "error";

const weekdays = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export default function BookingCalendar({ value, min, max, duration = 60, requiredSlots = 1, onChange }: Props) {
  const initial = parseISODate(value || min);
  const [view, setView] = useState({ year: initial.getFullYear(), month: initial.getMonth() });
  const [requestState, setRequestState] = useState<RequestState>("loading");
  const [availability, setAvailability] = useState<Record<string, AvailabilityDay>>({});

  useEffect(() => {
    const date = parseISODate(value);
    if (Number.isNaN(date.getTime())) return;
    setView({ year: date.getFullYear(), month: date.getMonth() });
  }, [value]);

  const cells = useMemo(() => {
    const first = new Date(view.year, view.month, 1);
    const offset = first.getDay();
    const total = new Date(view.year, view.month + 1, 0).getDate();
    const list: Array<{ iso: string; day: number } | null> = Array.from({ length: offset }, () => null);
    for (let day = 1; day <= total; day += 1) {
      list.push({ iso: toISODate(new Date(view.year, view.month, day)), day });
    }
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [view]);

  const rangeStart = toISODate(new Date(view.year, view.month, 1));
  const rangeEnd = toISODate(new Date(view.year, view.month + 1, 0));

  useEffect(() => {
    const controller = new AbortController();
    setRequestState("loading");
    setAvailability({});
    fetchAvailabilityRange(rangeStart, rangeEnd, duration, requiredSlots, { signal: controller.signal })
      .then(result => {
        setAvailability(Object.fromEntries(result.days.map(day => [day.date, day])));
        setRequestState("ready");
      })
      .catch(error => {
        if ((error as Error)?.name !== "AbortError") {
          setAvailability({});
          setRequestState("error");
        }
      });
    return () => controller.abort();
  }, [rangeStart, rangeEnd, duration, requiredSlots]);

  const minDate = parseISODate(min);
  const maxDate = parseISODate(max);
  const minMonth = minDate.getFullYear() * 12 + minDate.getMonth();
  const maxMonth = maxDate.getFullYear() * 12 + maxDate.getMonth();
  const currentMonth = view.year * 12 + view.month;
  const monthLabel = capitalize(new Date(view.year, view.month, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }));
  const today = todayISO();

  const shift = (delta: number) => {
    const next = new Date(view.year, view.month + delta, 1);
    setView({ year: next.getFullYear(), month: next.getMonth() });
  };

  return (
    <div className="bk-cal">
      <div className="bk-cal-head">
        <button type="button" onClick={() => shift(-1)} disabled={currentMonth <= minMonth} aria-label="Mês anterior"><ChevronLeft size={17} /></button>
        <p aria-live="polite"><span>{monthLabel}</span></p>
        <button type="button" onClick={() => shift(1)} disabled={currentMonth >= maxMonth} aria-label="Próximo mês"><ChevronRight size={17} /></button>
      </div>
      <div className="bk-cal-weekdays" aria-hidden="true">{weekdays.map(day => <span key={day}>{day}</span>)}</div>
      <div className="bk-cal-grid" key={`${view.year}-${view.month}`}>
        {cells.map((cell, index) => {
          if (!cell) return <span className="bk-cal-empty" key={`empty-${index}`} aria-hidden="true" />;
          const dayAvailability = availability[cell.iso];
          const closed = dayAvailability?.closed === true;
          const saturday = new Date(`${cell.iso}T12:00:00`).getDay() === 6;
          const outOfBounds = cell.iso < min || cell.iso > max;
          const unavailable = requestState === "ready" && !dayAvailability?.available;
          const disabled = closed || outOfBounds || requestState !== "ready" || dayAvailability?.available !== true;
          const selected = cell.iso === value;
          const lastSlot = slotsForDate(cell.iso, duration).slice(-1)[0];
          const isToday = cell.iso === today;
          const label = new Date(`${cell.iso}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
          const availabilityLabel = requestState === "loading" ? " (consultando disponibilidade)"
            : requestState === "error" ? " (disponibilidade não verificada)"
              : closed ? " (fechado)"
                : outOfBounds ? " (fora do período de agendamento)"
                    : unavailable ? ` (capacidade para menos de ${requiredSlots} visitas)`
                      : ` (capacidade para ${dayAvailability?.availableVisits} visitas)`;
          return (
            <button
              key={cell.iso}
              type="button"
              className={`bk-cal-day ${selected ? "is-selected" : ""} ${isToday ? "is-today" : ""} ${closed ? "is-closed" : ""} ${saturday ? "is-short" : ""} ${unavailable ? "is-unavailable" : ""}`}
              aria-pressed={selected}
              aria-current={isToday ? "date" : undefined}
              aria-label={`${label}${availabilityLabel}${saturday && dayAvailability?.available ? `; sábado, último início ${lastSlot}` : ""}`}
              disabled={disabled}
              onClick={() => onChange(cell.iso)}
            >
              {cell.day}
            </button>
          );
        })}
      </div>
      <p className="bk-cal-hint">{requestState === "loading"
        ? "Consultando os horários livres para as visitas escolhidas…"
        : requestState === "error"
          ? "Não foi possível confirmar a agenda. Nenhuma data será marcada como disponível; tente novamente em instantes."
              : `Escolha uma data com capacidade para pelo menos ${requiredSlots} ${requiredSlots === 1 ? "visita" : "visitas"}, considerando duração e horários já ocupados. Atendimento avulso: segunda a sábado; domingo fechado. Agendamento de amanhã até 120 dias.`}</p>
    </div>
  );
}
