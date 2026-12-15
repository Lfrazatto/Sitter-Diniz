import { useState } from "react";
import { Link, useParams } from "wouter";
import { ArrowRight, ArrowUpRight, ChevronDown, Clock3, MapPin, MessageCircle } from "lucide-react";
import { useSeo, SITE_URL } from "@/hooks/useSeo";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import Reveal from "@/components/site/Reveal";
import NotFound from "@/pages/NotFound";
import { catalog } from "@/lib/catalog";
import { servicesContent } from "@/lib/servicesContent";
import { neighborhoodBySlug, neighborhoods } from "@/lib/neighborhoods";

export default function Neighborhood() {
  const params = useParams<{ slug: string }>();
  const neighborhood = neighborhoodBySlug(params.slug || "");
  const [openFaq, setOpenFaq] = useState(0);

  const path = `/bairros/${neighborhood?.slug || ""}`;
  useSeo({
    title: neighborhood?.metaTitle || "Bairro não encontrado — Diniz Sitter",
    description: neighborhood?.metaDescription || "Página não encontrada.",
    path,
    noindex: !neighborhood,
    jsonLd: neighborhood ? {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Service",
          name: `Pet sitter em ${neighborhood.name}, Osasco`,
          description: neighborhood.metaDescription,
          serviceType: "Cuidado domiciliar de pets",
          areaServed: { "@type": "Place", name: `${neighborhood.name}, Osasco — SP` },
          provider: { "@type": "LocalBusiness", "@id": `${SITE_URL}/#business`, name: "Diniz Sitter", url: SITE_URL },
          url: `${SITE_URL}${path}`,
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Início", item: SITE_URL },
            { "@type": "ListItem", position: 2, name: "Bairros", item: `${SITE_URL}/bairros` },
            { "@type": "ListItem", position: 3, name: neighborhood.name, item: `${SITE_URL}${path}` },
          ],
        },
        {
          "@type": "FAQPage",
          mainEntity: neighborhood.faq.map((item) => ({
            "@type": "Question",
            name: item.question,
            acceptedAnswer: { "@type": "Answer", text: item.answer },
          })),
        },
      ],
    } : null,
  });

  if (!neighborhood) return <NotFound />;

  const others = neighborhoods.filter((item) => item.slug !== neighborhood.slug);

  return <div className="site-shell">
    <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
    <SiteHeader />
    <main id="conteudo">
      <section className="ds-services-hero">
        <div className="ds-wrap">
          <Reveal>
            <nav className="ds-breadcrumb" aria-label="Você está aqui">
              <Link href="/">Início</Link><span aria-hidden="true">/</span>
              <Link href="/bairros">Bairros</Link><span aria-hidden="true">/</span>
              <span aria-current="page">{neighborhood.name}</span>
            </nav>
            <p className="ds-eyebrow"><span /> {neighborhood.name} · Osasco</p>
            <h1>Pet sitter no <em>{neighborhood.name}.</em></h1>
            <p className="ds-lead">{neighborhood.intro}</p>
            <div className="ds-hero-actions">
              <a className="ds-btn" href="/#agendamento">Agendar atendimento <ArrowUpRight size={16} aria-hidden="true" /></a>
              <a className="ds-btn ds-btn-ghost" href="https://wa.me/5511933753207" target="_blank" rel="noreferrer"><MessageCircle size={16} aria-hidden="true" /> Falar no WhatsApp</a>
            </div>
            <ul className="ds-facts">
              <li><Clock3 size={16} aria-hidden="true" /> Seg a sex, 8h às 20h</li>
              <li><Clock3 size={16} aria-hidden="true" /> Sábado, 8h às 15h</li>
              <li><MapPin size={16} aria-hidden="true" /> {neighborhood.name}, Osasco</li>
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="ds-section">
        <div className="ds-wrap ds-story-grid">
          <Reveal>
            <p className="ds-eyebrow"><span /> Como é o atendimento</p>
            <h2>Cuidado no ritmo <em>do seu pet.</em></h2>
          </Reveal>
          <Reveal delay={60} className="ds-story-copy">
            {neighborhood.paragraphs.map((paragraph) => <p key={paragraph.slice(0, 24)}>{paragraph}</p>)}
          </Reveal>
        </div>
      </section>

      <section className="ds-section" aria-labelledby="titulo-servicos-bairro">
        <div className="ds-wrap">
          <Reveal>
            <div className="ds-section-head">
              <div>
                <p className="ds-eyebrow"><span /> Serviços</p>
                <h2 id="titulo-servicos-bairro">O que dá para agendar <em>no {neighborhood.name}.</em></h2>
              </div>
              <p>Os valores vêm do painel da Mariana e são atualizados automaticamente no agendamento.</p>
            </div>
          </Reveal>
          <div className="ds-specialty-list">
            {servicesContent.map((service, index) => <Reveal key={service.id} delay={index * 30}>
              <a className="ds-specialty-link" href={`/servicos/${service.slug}`}>
                <span>{catalog.find((entry) => entry.id === service.id)?.title ?? service.h1.replace(/,$/, "")}</span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </Reveal>)}
          </div>
        </div>
      </section>

      <section className="ds-section ds-faq" aria-labelledby="titulo-faq-bairro">
        <div className="ds-wrap ds-faq-grid">
          <Reveal className="ds-faq-copy">
            <p className="ds-eyebrow"><span /> Dúvidas</p>
            <h2 id="titulo-faq-bairro">Perguntas de quem mora <em>no {neighborhood.name}.</em></h2>
            <p className="ds-lead-sm">Não encontrou a sua? <a className="ds-link-inline" href="/#contato">Manda uma mensagem</a>.</p>
          </Reveal>
          <div className="ds-faq-list">
            {neighborhood.faq.map((item, index) => <div className={`ds-faq-item ${openFaq === index ? "is-open" : ""}`} key={item.question}>
              <button type="button" aria-expanded={openFaq === index} onClick={() => setOpenFaq(openFaq === index ? -1 : index)}>
                <span>{item.question}</span><ChevronDown size={18} aria-hidden="true" />
              </button>
              <div className="ds-faq-answer" hidden={openFaq !== index}><p>{item.answer}</p></div>
            </div>)}
          </div>
        </div>
      </section>

      <section className="ds-section" aria-labelledby="titulo-outros-bairros">
        <div className="ds-wrap">
          <Reveal>
            <div className="ds-section-head">
              <div>
                <p className="ds-eyebrow"><span /> Outros bairros</p>
                <h2 id="titulo-outros-bairros">Também atendemos <em>perto de você.</em></h2>
              </div>
              <Link className="ds-link" href="/bairros">Ver todos os bairros <ArrowRight size={15} aria-hidden="true" /></Link>
            </div>
          </Reveal>
          <div className="ds-specialty-list">
            {others.map((item) => <a className="ds-specialty-link" key={item.slug} href={`/bairros/${item.slug}`}>
              <span>{item.name}</span><ArrowUpRight size={16} aria-hidden="true" />
            </a>)}
          </div>
        </div>
      </section>
    </main>
    <SiteFooter />
  </div>;
}
