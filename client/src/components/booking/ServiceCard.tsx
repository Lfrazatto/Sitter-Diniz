import { Check, Clock3, Plus, type LucideIcon } from "lucide-react";
import { Bath, Droplets, Footprints, HeartPulse, House, Sparkles, Stethoscope, Utensils } from "lucide-react";
import { money, type Service } from "@/lib/booking";

const icons: Record<string, LucideIcon> = {
  viagem: House,
  pos: Stethoscope,
  fluido: Droplets,
  banho: Bath,
  alimentacao: Utensils,
  higiene: Sparkles,
  passeios: Footprints,
  especiais: HeartPulse,
};

type Props = { service: Service; selected: boolean; onToggle: () => void };

export default function ServiceCard({ service, selected, onToggle }: Props) {
  const Icon = icons[service.id] || Sparkles;
  return (
    <article className={`bk-service ${selected ? "is-selected" : ""}`}>
      <button
        type="button"
        className="bk-service-hit"
        aria-pressed={selected}
        aria-label={`${selected ? "Remover" : "Adicionar"} ${service.title}, ${money(service.price)} por visita`}
        onClick={onToggle}
      >
        <span className="bk-service-top">
          <span className="bk-service-icon" aria-hidden="true"><Icon size={19} /></span>
          <span className="bk-service-tag">{service.tag}</span>
          <span className="bk-service-toggle" aria-hidden="true">{selected ? <Check size={14} /> : <Plus size={14} />}</span>
        </span>
        <span className="bk-service-title">{service.title}</span>
        <span className="bk-service-desc">{service.desc}</span>
        <span className="bk-service-foot">
          <span className="bk-service-price">{money(service.price)}<small>/visita</small></span>
          <span className="bk-service-duration"><Clock3 size={13} aria-hidden="true" /> {service.duration} min</span>
        </span>
      </button>
    </article>
  );
}
