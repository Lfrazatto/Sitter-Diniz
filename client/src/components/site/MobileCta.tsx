import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { CalendarDays, MessageCircle } from "lucide-react";

const WHATSAPP = "https://wa.me/5511933753207";
const SUGGESTED = "Oi, Mariana! Vi o site do Diniz Sitter e gostaria de saber mais sobre os atendimentos para meu pet.";

type ServicePrice = { id: string; priceCents: number; active?: boolean };

/**
 * Barra fixa de conversão para celulares, com área segura para aparelhos com notch,
 * e botão flutuante do WhatsApp. Fica oculta no painel administrativo.
 */
export default function MobileCta() {
  const [path] = useLocation();
  const [fromCents, setFromCents] = useState(3000);

  useEffect(() => {
    fetch("/api/settings")
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        const services: ServicePrice[] = Array.isArray(data?.services) ? data.services : [];
        const prices = services.filter((service) => service.active !== false && service.priceCents > 0).map((service) => service.priceCents);
        if (prices.length) setFromCents(Math.min(...prices));
      })
      .catch(() => undefined);
  }, []);

  if (path.startsWith("/admin")) return null;

  const price = (fromCents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0, maximumFractionDigits: 0 });

  return <>
    <a className="ds-wa-float" href={`${WHATSAPP}?text=${encodeURIComponent(SUGGESTED)}`} target="_blank" rel="noreferrer" aria-label="Falar com a Mariana no WhatsApp">
      <MessageCircle size={22} aria-hidden="true" />
    </a>
    <div className="ds-mobile-cta">
      <a className="ds-mobile-cta-main" href="/#agendamento">
        <CalendarDays size={18} aria-hidden="true" />
        <span><b>Agendar atendimento</b><small>a partir de {price}</small></span>
      </a>
      <a className="ds-mobile-cta-wa" href={`${WHATSAPP}?text=${encodeURIComponent(SUGGESTED)}`} target="_blank" rel="noreferrer" aria-label="Conversar no WhatsApp">
        <MessageCircle size={20} aria-hidden="true" />
      </a>
    </div>
  </>;
}
