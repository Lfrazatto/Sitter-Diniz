import { useState } from "react";
import { Clock3 } from "lucide-react";
import { maxTimes } from "@/lib/booking";

type Props = { value: string[]; slots: string[]; closed?: boolean; booked: string[]; loading: boolean; error?: string; onChange: (time: string) => void; onClear: () => void };

export default function TimeSlots({ value, slots, closed, booked, loading, error, onChange, onClear }: Props) {
  const [warning, setWarning] = useState("");

  const handle = (time: string) => {
    if (!value.includes(time) && value.length >= maxTimes) {
      setWarning(`Você pode escolher até ${maxTimes} horários no mesmo dia. Remova um para trocar.`);
      return;
    }
    setWarning("");
    onChange(time);
  };

  const free = slots.filter(time => !booked.includes(time)).length;

  return (
    <div className="bk-slots">
      <div className="bk-slots-head">
        <div>
          <b><Clock3 size={15} aria-hidden="true" /> Horários do dia</b>
          <small>{loading ? "Consultando a agenda..." : error ? "Disponibilidade não confirmada" : `${free} horários livres · escolha até ${maxTimes}`}</small>
        </div>
        <div className="bk-slots-counter" aria-live="polite">
          <span>{value.length}/{maxTimes}</span>
          {value.length > 0 && <button type="button" onClick={() => { setWarning(""); onClear(); }}>Limpar</button>}
        </div>
      </div>
      {error ? (
        <p className="bk-notice error" role="alert">{error}</p>
      ) : closed ? (
        <p className="bk-notice" role="status">Domingo é nosso dia de descanso. Escolha outra data.</p>
      ) : loading ? (
        <div className="bk-slots-skeleton" aria-hidden="true">
          {slots.map(time => <span key={time} />)}
        </div>
      ) : (
        <div className="bk-slots-grid">
          {slots.map(time => {
            const busy = booked.includes(time);
            const chosen = value.includes(time);
            return (
              <button
                key={time}
                type="button"
                aria-pressed={chosen}
                aria-label={`Horário ${time}${busy ? " reservado" : chosen ? " selecionado" : " disponível"}`}
                className={`bk-slot ${busy ? "is-busy" : ""} ${chosen ? "is-chosen" : ""}`}
                disabled={busy}
                onClick={() => handle(time)}
              >
                {time}
              </button>
            );
          })}
        </div>
      )}
      {!closed && !error && <div className="bk-legend" aria-hidden="true">
        <span><i className="is-free" /> Disponível</span>
        <span><i className="is-chosen" /> Selecionado</span>
        <span><i className="is-busy" /> Reservado</span>
      </div>}
      {warning && <p className="bk-notice error" role="alert">{warning}</p>}
      {!closed && !error && !loading && free === 0 && <p className="bk-notice" role="status">Todos os horários deste dia já estão reservados. Escolha outra data.</p>}
    </div>
  );
}
