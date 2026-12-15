import { Instagram, MessageCircle, PawPrint } from "lucide-react";
import { resetConsent } from "@/lib/analytics";
import { servicesContent } from "@/lib/servicesContent";

export default function SiteFooter() {
  return <footer className="ds-footer">
    <div className="ds-wrap">
      <div className="ds-footer-grid">
        <div className="ds-footer-brand">
          <img src="/logo-cream.svg" alt="Diniz Sitter" width={190} height={48} loading="lazy" decoding="async" />
          <p>Cuidado domiciliar para cães, gatos e pequenos animais, com atenção individual e atualizações para o tutor.</p>
          <a className="ds-btn ds-btn-light ds-btn-sm" href="/#agendamento">Agendar atendimento</a>
        </div>
        <div>
          <h3>Navegação</h3>
          <ul>
            <li><a href="/">Início</a></li>
            <li><a href="/servicos">Serviços</a></li>
            <li><a href="/avaliacoes">Avaliações e galeria</a></li>
            <li><a href="/#sobre">Sobre a Mariana</a></li>
            <li><a href="/#diferenciais">Diferenciais</a></li>
            <li><a href="/#duvidas">Dúvidas frequentes</a></li>
            <li><a href="/meus-agendamentos">Minhas reservas</a></li>
          </ul>
        </div>
        <div>
          <h3>Serviços</h3>
          <ul>
            {["viagem", "alimentacao", "higiene", "passeios", "especiais"].map((id) => {
              const service = servicesContent.find((entry) => entry.id === id);
              if (!service) return null;
              const title = { viagem: "Visita domiciliar", alimentacao: "Alimentação e hidratação", higiene: "Higiene e limpeza", passeios: "Passeios e atividades", especiais: "Cuidados especiais" }[id];
              return <li key={id}><a href={`/servicos/${service.slug}`}>{title}</a></li>;
            })}
            <li><a href="/servicos">Ver todos os serviços</a></li>
          </ul>
        </div>
        <div>
          <h3>Contato</h3>
          <div className="ds-footer-contact">
            <a href="https://wa.me/5511933753207" target="_blank" rel="noreferrer"><MessageCircle size={15} aria-hidden="true" /> (11) 93375-3207</a>
            <a href="https://www.instagram.com/diniz.sitter" target="_blank" rel="noreferrer"><Instagram size={15} aria-hidden="true" /> @diniz.sitter</a>
            <a href="/#contato"><PawPrint size={15} aria-hidden="true" /> Osasco e região · SP</a>
          </div>
          <ul style={{ marginTop: 16 }}>
            <li><a href="/politica-de-privacidade">Política de Privacidade</a></li>
            <li><a href="/termos-de-uso">Termos de Uso</a></li>
            <li><button type="button" className="ds-footer-consent" onClick={resetConsent}>Preferências de cookies</button></li>
          </ul>
        </div>
      </div>
      <div className="ds-footer-bottom">
        <span>© 2026 Diniz Sitter · Mariana Diniz. Todos os direitos reservados.</span>
        <span>Feito com carinho em Osasco · Atendimento de segunda a sexta, das 8h às 19h, e sábado, das 8h às 15h. Domingo fechado.</span>
      </div>
    </div>
  </footer>;
}
