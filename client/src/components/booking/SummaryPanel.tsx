import { useEffect, useState } from "react";
import { ChevronDown, ShieldCheck } from "lucide-react";
import AnimatedMoney from "./AnimatedMoney";
import { formatDate, money, type Service } from "@/lib/booking";

type Props = {
  selected: Service[];
  times: string[];
  date: string;
  perVisit: number;
  servicePerVisit: number;
  travelFeeCents: number;
  duration: number;
  totalCents: number;
  step: number;
  holdTotalCents?: number | null;
};

function useCompactLayout() {
  const [compact, setCompact] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 960px)").matches);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 960px)");
    const update = () => setCompact(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return compact;
}

export default function SummaryPanel({ selected, times, date, perVisit, servicePerVisit, travelFeeCents, duration, totalCents, step, holdTotalCents }: Props) {
  const [open, setOpen] = useState(false);
  const compact = useCompactLayout();
  const visits = Math.max(1, times.length);
  const effectiveCents = step >= 4 && holdTotalCents ? holdTotalCents : totalCents;
  const detailsId = "bk-summary-details";

  return (
    <aside className={`bk-summary ${open ? "is-open" : ""}`} aria-label="Resumo do agendamento">
      <button type="button" className="bk-summary-toggle" aria-expanded={open} aria-controls={detailsId} onClick={() => setOpen(value => !value)}>
        <span className="bk-summary-toggle-label">
          <small>Resumo do pedido</small>
          <b><AnimatedMoney cents={effectiveCents} /></b>
        </span>
        <span className="bk-summary-chevron" aria-hidden="true"><ChevronDown size={18} /></span>
      </button>
      <div className="bk-summary-details" id={detailsId} hidden={compact && !open}>
        <header>
          <p className="bk-summary-eyebrow">Seu pedido</p>
          <h3>Resumo do cuidado</h3>
        </header>
        <ul className="bk-summary-services">
          {selected.length ? selected.map(service => (
            <li key={service.id}>
              <span>{service.title}</span>
              <b>{money(service.price)}</b>
            </li>
          )) : <li className="bk-summary-empty">Nenhum serviço escolhido ainda</li>}
        </ul>
        <dl className="bk-summary-rows">
          <div><dt>Visitas</dt><dd>{times.length ? `${times.length} ${times.length === 1 ? "visita" : "visitas"}` : "a definir"}</dd></div>
          <div><dt>Duração por visita</dt><dd>{duration || 0} min</dd></div>
          <div><dt>Tempo total</dt><dd>{times.length ? `${duration * times.length} min` : `${duration} min por visita`}</dd></div>
          <div><dt>Serviços por visita</dt><dd>{money(servicePerVisit)}</dd></div>
          <div><dt>Locomoção ida e volta · por visita</dt><dd>{money(travelFeeCents / 100)}</dd></div>
          <div><dt>Total por visita</dt><dd>{money(perVisit)}</dd></div>
          <div className="bk-summary-date"><dt>Data</dt><dd>{date ? formatDate(date) : "a escolher"}</dd></div>
          <div className="bk-summary-date"><dt>Horários</dt><dd>{times.length ? times.join(" · ") : "a escolher"}</dd></div>
        </dl>
        <div className="bk-summary-total">
          <span>Total <small>· {visits} {visits === 1 ? "visita" : "visitas"}</small></span>
          <b><AnimatedMoney cents={effectiveCents} /></b>
        </div>
        <p className="bk-summary-note"><ShieldCheck size={14} aria-hidden="true" /> Locomoção multiplicada por visita. Se combinar mais serviços na mesma visita, não há outra taxa; o total é recalculado no servidor.</p>
      </div>
    </aside>
  );
}
