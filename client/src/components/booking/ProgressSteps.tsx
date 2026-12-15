import { Check } from "lucide-react";

const steps = [
  { number: 1, label: "Serviços", hint: "Escolha o cuidado" },
  { number: 2, label: "Data e horários", hint: "Monte as visitas" },
  { number: 3, label: "Seus dados", hint: "Quem e onde" },
  { number: 4, label: "Pagamento", hint: "Confirme a reserva" },
];

type Props = { current: number; onNavigate: (step: number) => void };

export default function ProgressSteps({ current, onNavigate }: Props) {
  const finished = current > steps.length;
  const active = Math.min(current, 4);
  const percent = finished ? 100 : ((active - 1) / (steps.length - 1)) * 100;
  return (
    <nav className="bk-progress" aria-label="Etapas do agendamento">
      <div className="bk-progress-track" aria-hidden="true">
        <span className="bk-progress-fill" style={{ width: `${percent}%` }} />
      </div>
      <ol>
        {steps.map((item) => {
          const state = finished || item.number < active ? "done" : item.number === active ? "current" : "todo";
          const reachable = item.number < active;
          return (
            <li key={item.number} className={`bk-progress-step ${state}`}>
              <button
                type="button"
                onClick={() => reachable && onNavigate(item.number)}
                disabled={!reachable}
                aria-current={state === "current" ? "step" : undefined}
                aria-label={`${String(item.number).padStart(2, "0")} ${item.label} ${item.hint} — etapa ${item.number} de 4${state === "done" ? " (concluída)" : state === "current" ? " (atual)" : ""}`}
              >
                <span className="bk-progress-dot">{state === "done" ? <Check size={14} aria-hidden="true" /> : String(item.number).padStart(2, "0")}</span>
                <span className="bk-progress-text"><b>{item.label}</b><small>{item.hint}</small></span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
