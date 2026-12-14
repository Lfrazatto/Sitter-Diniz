import { PawPrint } from "lucide-react";
import { useSeo } from "@/hooks/useSeo";

export default function NotFound() {
  useSeo({ title: "Página não encontrada — Diniz Sitter", description: "A página que você procurou não existe ou foi movida. Volte ao início e agende o cuidado do seu pet.", path: "/404", noindex: true });
  return (
    <div className="site-shell notfound-page">
      <main id="conteudo" className="notfound-card">
        <span className="brand-mark" aria-hidden="true"><PawPrint size={20} /></span>
        <p className="eyebrow">Diniz Sitter</p>
        <h1>Essa página não existe.</h1>
        <p>O link pode ter mudado ou sido digitado errado. Que tal voltar e cuidar do seu pet?</p>
        <div className="notfound-actions"><a className="button" href="/">Voltar ao início</a><a className="outline-button" href="/servicos">Ver serviços</a><a className="outline-button" href="/meus-agendamentos">Minhas reservas</a></div>
      </main>
    </div>
  );
}
