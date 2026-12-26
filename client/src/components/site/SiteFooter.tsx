import { Instagram, MessageCircle, PawPrint } from "lucide-react";
import { useSyncExternalStore } from "react";
import { isConsentPanelOpen, resetConsent, subscribeConsentPanel } from "@/lib/analytics";
import { catalogForPrices } from "@/lib/catalog";
import { useServicePrices } from "@/lib/prices";
import { serviceSlug } from "@/lib/serviceSlugs";
import { servicesContent } from "@/lib/servicesContent";
import { useSiteContent } from "@/lib/siteContent";

export default function SiteFooter() {
  const content = useSiteContent();
  const services = catalogForPrices(useServicePrices()).slice(0, 4);
  const consentOpen = useSyncExternalStore(subscribeConsentPanel, isConsentPanelOpen, () => false);
  return <footer className="ds-footer">
    <div className="ds-wrap">
      <div className="ds-footer-grid">
        <div className="ds-footer-brand">
          <img src="/logo-cream.svg" alt="Diniz Sitter" width={190} height={48} loading="lazy" decoding="async" />
          <p>{content["footer.text"]}</p>
          <a className="ds-footer-mail" href={`mailto:${content["contact.email"]}`}>{content["contact.email"]}</a>
          <a className="ds-btn ds-btn-light ds-btn-sm" href="/#agendamento">Agendar atendimento</a>
        </div>
        <div>
          <h3>Navegação</h3>
          <ul>
            <li><a href="/">Início</a></li>
            <li><a href="/servicos">Serviços</a></li>
            <li><a href="/avaliacoes">Avaliações e galeria</a></li>
            <li><a href="/sobre-a-mariana">Sobre a Mariana</a></li>
            <li><a href="/sobre-a-mariana">Formação e método</a></li>
            <li><a href="/bairros">Bairros atendidos</a></li>
            <li><a href="/#duvidas">Dúvidas frequentes</a></li>
            <li><a href="/meus-agendamentos">Minhas reservas</a></li>
          </ul>
        </div>
        <div>
          <h3>Serviços</h3>
          <ul>
            {services.map(service => {
              const slug = servicesContent.find(item => item.id === service.id)?.slug || serviceSlug(service.id);
              return <li key={service.id}><a href={slug ? `/servicos/${slug}` : `/?service=${service.id}#agendamento`}>{service.title}</a></li>;
            })}
            <li><a href="/servicos">Ver todos os serviços</a></li>
          </ul>
        </div>
        <div>
          <h3>Contato</h3>
          <div className="ds-footer-contact">
            <a href={`https://wa.me/${content["contact.whatsapp"]}`} target="_blank" rel="noreferrer"><MessageCircle size={15} aria-hidden="true" /> (11) 93375-3207</a>
            <a href="https://www.instagram.com/diniz.sitter" target="_blank" rel="noreferrer"><Instagram size={15} aria-hidden="true" /> @diniz.sitter</a>
            <a href="/#contato"><PawPrint size={15} aria-hidden="true" /> Osasco e região · SP</a>
          </div>
          <ul style={{ marginTop: 16 }}>
            <li><a href="/politica-de-privacidade">Política de Privacidade</a></li>
            <li><a href="/termos-de-uso">Termos de Uso</a></li>
            <li><button type="button" className="ds-footer-consent" onClick={resetConsent} aria-haspopup="dialog" aria-controls="ds-consent-dialog" aria-expanded={consentOpen}>Preferências de cookies</button></li>
          </ul>
        </div>
      </div>
      <div className="ds-footer-bottom">
        <span>© 2026 Diniz Sitter · Mariana Diniz. Todos os direitos reservados.</span>
        <span>Feito com carinho em Osasco · Avulsos: seg–sex 8h–20h e sáb 8h–15h; domingo fechado. Pacotes podem incluir domingo 8h–15h, conforme disponibilidade.</span>
      </div>
    </div>
  </footer>;
}
