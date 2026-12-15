import { ArrowRight, PawPrint } from "lucide-react";
import { useSeo } from "@/hooks/useSeo";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";

export default function NotFound() {
  useSeo({ title: "Página não encontrada — Diniz Sitter", description: "A página que você procurou não existe ou foi movida. Volte ao início e agende o cuidado do seu pet.", path: "/404", noindex: true });
  return <div className="site-shell">
    <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
    <SiteHeader />
    <main id="conteudo" className="ds-section ds-notfound">
      <div className="ds-notfound-card">
        <span className="ds-notfound-mark" aria-hidden="true"><PawPrint size={26} /></span>
        <p className="ds-eyebrow"><span /> Erro 404</p>
        <h1>Essa página <em>não existe.</em></h1>
        <p>O link pode ter mudado ou sido digitado errado. Que tal voltar e cuidar do seu pet?</p>
        <div className="ds-notfound-actions">
          <a className="ds-btn" href="/">Voltar ao início <ArrowRight size={16} aria-hidden="true" /></a>
          <a className="ds-btn ds-btn-ghost" href="/servicos">Ver serviços</a>
          <a className="ds-btn ds-btn-ghost" href="/meus-agendamentos">Minhas reservas</a>
        </div>
      </div>
    </main>
    <SiteFooter />
  </div>;
}
