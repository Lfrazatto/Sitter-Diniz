import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { capitalize, isClosedDate, parseISODate, slotsForDate, toISODate, todayISO } from "@/lib/booking";

type Props = { value: string; min: string; max: string; duration?: number; onChange: (date: string) => void };

const weekdays = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export default function BookingCalendar({ value, min, max, duration, onChange }: Props) {
  const initial = parseISODate(value || min);
  const [view, setView] = useState({ year: initial.getFullYear(), month: initial.getMonth() });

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
          const closed = isClosedDate(cell.iso);
          const saturday = new Date(`${cell.iso}T12:00:00`).getDay() === 6;
          const disabled = closed || cell.iso < min || cell.iso > max;
          const selected = cell.iso === value;
          const lastSlot = slotsForDate(cell.iso, duration).slice(-1)[0];
          const isToday = cell.iso === today;
          const label = new Date(`${cell.iso}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
          return (
            <button
              key={cell.iso}
              type="button"
              className={`bk-cal-day ${selected ? "is-selected" : ""} ${isToday ? "is-today" : ""} ${closed ? "is-closed" : ""} ${saturday ? "is-short" : ""}`}
              aria-pressed={selected}
              aria-current={isToday ? "date" : undefined}
              aria-label={`${label}${closed ? " (fechado)" : disabled ? " (indisponível)" : saturday ? ` (sábado, último horário ${lastSlot})` : ""}`}
              disabled={disabled}
              onClick={() => onChange(cell.iso)}
            >
              {cell.day}
            </button>
          );
        })}
      </div>
      <p className="bk-cal-hint">Atendemos de segunda a sexta, das 8h às 20h (última visita começa às 19h), e aos sábados até as 15h. Domingo é fechado. Escolha uma data a partir de amanhã, em até 120 dias.</p>
    </div>
  );
}
