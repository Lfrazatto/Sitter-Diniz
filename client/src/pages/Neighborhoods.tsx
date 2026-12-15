import { ArrowUpRight } from "lucide-react";
import { useSeo } from "@/hooks/useSeo";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import Reveal from "@/components/site/Reveal";
import { neighborhoods } from "@/lib/neighborhoods";

export default function Neighborhoods() {
  useSeo({
    title: "Pet sitter por bairro em Osasco | Diniz Sitter",
    description: "Pet sitter nos bairros de Osasco: Centro, Km 18, Presidente Altino, Vila Yara, Jardim D'Abril e Bela Vista. Visita domiciliar com agendamento online.",
    path: "/bairros",
  });

  return <div className="site-shell">
    <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
    <SiteHeader />
    <main id="conteudo">
      <section className="ds-services-hero">
        <div className="ds-wrap">
          <Reveal>
            <p className="ds-eyebrow"><span /> Onde a Mariana atende</p>
            <h1>Pet sitter em <em>Osasco e região.</em></h1>
            <p className="ds-lead">O atendimento é domiciliar: a Mariana vai até o seu endereço, segue a rotina combinada e envia atualizações. Escolha o seu bairro para ver os detalhes de acesso e as perguntas mais comuns.</p>
            <div className="ds-hero-actions">
              <a className="ds-btn" href="/#agendamento">Agendar atendimento <ArrowUpRight size={16} aria-hidden="true" /></a>
              <a className="ds-btn ds-btn-ghost" href="/servicos">Ver todos os serviços</a>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="ds-section" aria-labelledby="titulo-bairros">
        <div className="ds-wrap">
          <Reveal>
            <div className="ds-section-head">
              <div>
                <p className="ds-eyebrow"><span /> Bairros</p>
                <h2 id="titulo-bairros">Páginas por <em>bairro.</em></h2>
              </div>
              <p>Se o seu bairro não estiver na lista, informe o CEP no agendamento: a área de cobertura é Osasco e região.</p>
            </div>
          </Reveal>
          <div className="ds-specialty-list">
            {neighborhoods.map((item, index) => <Reveal key={item.slug} delay={index * 40}>
              <a className="ds-specialty-link" href={`/bairros/${item.slug}`}>
                <span>{item.name}</span><ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </Reveal>)}
          </div>
        </div>
      </section>
    </main>
    <SiteFooter />
  </div>;
}
