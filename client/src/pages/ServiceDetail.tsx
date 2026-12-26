import { useEffect, useState } from "react";
import { Link, useParams } from "wouter";
import { ArrowLeft, ArrowRight, ArrowUpRight, Camera, ChevronDown, Clock3, Heart, MapPin, MessageCircle, PawPrint, ShieldCheck, Sparkles } from "lucide-react";
import { useSeo, SITE_URL } from "@/hooks/useSeo";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import Reveal from "@/components/site/Reveal";
import NotFound from "@/pages/NotFound";
import { catalog, money } from "@/lib/catalog";
import { useCommercialPricing, useServicePrices } from "@/lib/prices";
import { servicesContent, serviceBySlug } from "@/lib/servicesContent";
import { track } from "@/lib/analytics";

const WHATSAPP = "https://wa.me/5511933753207";

export default function ServiceDetail() {
  const params = useParams<{ slug: string }>();
  const service = serviceBySlug(params.slug || "");
  const prices = useServicePrices();
  const commercial = useCommercialPricing();
  const [openFaq, setOpenFaq] = useState(0);
  const price = prices.find((entry) => entry.id === service?.id);

  const meta = service ? {
    title: service.metaTitle,
    description: service.metaDescription,
    path: `/servicos/${service.slug}`,
  } : { title: "Serviço não encontrado — Diniz Sitter", description: "Página não encontrada.", path: "/servicos" };

  const serviceActive = Boolean(service && price);
  useSeo({ ...meta, noindex: !serviceActive });

  useEffect(() => {
    if (!service || !serviceActive) return;
    track("view_item", { item_id: service.id, item_name: catalog.find((entry) => entry.id === service.id)?.title || service.id });
    const id = "service-jsonld";
    document.getElementById(id)?.remove();
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = id;
    script.text = JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Service",
          "@id": `${SITE_URL}/servicos/${service.slug}#servico`,
          name: catalog.find((item) => item.id === service.id)?.title || service.h1,
          description: service.metaDescription,
          serviceType: catalog.find((item) => item.id === service.id)?.title,
          areaServed: [{ "@type": "City", name: "Osasco" }, { "@type": "AdministrativeArea", name: "Região de Osasco" }],
          provider: { "@type": "LocalBusiness", "@id": `${SITE_URL}/#negocio`, name: "Diniz Sitter", url: SITE_URL },
          url: `${SITE_URL}/servicos/${service.slug}`,
          ...(price ? { offers: { "@type": "Offer", price: (price.priceCents / 100).toFixed(2), priceCurrency: "BRL", availability: "https://schema.org/InStock", url: `${SITE_URL}/servicos/${service.slug}`, seller: { "@type": "LocalBusiness", "@id": `${SITE_URL}/#negocio`, name: "Diniz Sitter" } } } : {}),
        },
        {
          "@type": "FAQPage",
          "@id": `${SITE_URL}/servicos/${service.slug}#faq`,
          mainEntity: service.faq.map((item) => ({
            "@type": "Question",
            name: item.question,
            acceptedAnswer: { "@type": "Answer", text: item.answer },
          })),
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Início", item: SITE_URL },
            { "@type": "ListItem", position: 2, name: "Serviços", item: `${SITE_URL}/servicos` },
            { "@type": "ListItem", position: 3, name: catalog.find((item) => item.id === service.id)?.title || service.h1, item: `${SITE_URL}/servicos/${service.slug}` },
          ],
        },
      ],
    });
    document.head.appendChild(script);
    return () => { document.getElementById(id)?.remove(); };
  }, [service, price, serviceActive]);

  if (!service || !price) return <NotFound />;

  const item = catalog.find((entry) => entry.id === service.id);
  const Icon = item?.icon || PawPrint;
  const others = servicesContent.filter((entry) => entry.slug !== service.slug).slice(0, 3);

  return <div className="site-shell">
    <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
    <SiteHeader />
    <main id="conteudo">
      <section className="ds-service-hero">
        <div className="ds-wrap">
          <nav className="ds-breadcrumb" aria-label="Você está aqui">
            <Link href="/">Início</Link><span aria-hidden="true">/</span>
            <Link href="/servicos">Serviços</Link><span aria-hidden="true">/</span>
            <span aria-current="page">{item?.title}</span>
          </nav>
          <div className="ds-service-hero-grid">
            <div>
              <p className="ds-eyebrow"><span /> {item?.category}</p>
              <h1>{service.h1} <em>{service.h1Em}</em></h1>
              <p className="ds-lead">{service.intro}</p>
              <div className="ds-hero-actions">
                <a className="ds-btn ds-btn-lg" href={`/?service=${service.id}#agendamento`}>Agendar {item?.title.toLowerCase()} <ArrowUpRight size={17} aria-hidden="true" /></a>
                <a className="ds-btn ds-btn-ghost ds-btn-lg" href={`${WHATSAPP}?text=${encodeURIComponent(`Oi, Mariana! Quero saber mais sobre ${item?.title.toLowerCase()} para o meu pet.`)}`} target="_blank" rel="noreferrer">Tirar dúvidas <MessageCircle size={16} aria-hidden="true" /></a>
              </div>
              <ul className="ds-service-facts">
                <li><ShieldCheck size={16} aria-hidden="true" /> Formação em Auxiliar Veterinária</li>
                <li><Camera size={16} aria-hidden="true" /> Atualizações durante a visita</li>
                <li><MapPin size={16} aria-hidden="true" /> Osasco e região</li>
              </ul>
            </div>
            <aside className="ds-service-card is-price" aria-label="Valor e duração">
              <span className="ds-service-icon"><Icon size={22} aria-hidden="true" /></span>
              <p className="ds-eyebrow"><span /> Valor por visita</p>
              <strong>{price ? money(price.priceCents) : "Consulte"}</strong>
              <span className="ds-service-duration"><Clock3 size={14} aria-hidden="true" /> {price ? `${price.duration} min por visita` : "duração no agendamento"}</span>
              <p>Valor do serviço antes da locomoção. Para visita avulsa, soma-se {money(commercial.travelFeeCents)} por visita (ida e volta); a locomoção é cobrada uma vez, mesmo ao combinar serviços. O total é recalculado no servidor.</p>
              <a className="ds-btn" href={`/?service=${service.id}#agendamento`}>Escolher data e horário <ArrowRight size={15} aria-hidden="true" /></a>
              <small>Avulso: seg–sex 8h–20h, sábado 8h–15h; domingo fechado. Pacotes podem incluir domingo 8h–15h, conforme disponibilidade.</small>
            </aside>
          </div>
        </div>
      </section>

      {commercial.packagePricesCents[service.id] && <section className="ds-section ds-detail-packages" aria-labelledby="titulo-pacote-servico">
        <div className="ds-wrap"><Reveal><div className="ds-section-head"><div><p className="ds-eyebrow"><span /> Locomoção inclusa</p><h2 id="titulo-pacote-servico">Pacotes de <em>{item?.title.toLowerCase()}.</em></h2></div><p>Todos consideram 2 visitas por dia, durante todos os dias do período. As datas e os horários são combinados antes de confirmar.</p></div></Reveal>
          <div className="ds-detail-package-grid">{commercial.packagePricesCents[service.id].map((cents, index) => <article key={index}><span>{index + 1} {index ? "semanas" : "semana"} · {(index + 1) * 7} dias</span><b>{money(cents / 100)}</b><small>2 visitas/dia · {(index + 1) * 14} visitas · ida e volta inclusas</small><a className="ds-btn" href={`/?mode=package&service=${service.id}&weeks=${index + 1}#agendamento`}>Solicitar pacote</a></article>)}</div>
          <p className="ds-package-notice">Frequência diferente ou visitas extras alteram o preço. Solicite um orçamento; nenhum valor será estimado sem confirmação. Pacotes não incluem Banho simples.</p>
        </div>
      </section>}

      <section className="ds-section ds-service-body">
        <div className="ds-wrap ds-service-body-grid">
          <Reveal>
            <div className="ds-service-block">
              <p className="ds-eyebrow"><span /> O que está incluído</p>
              <h2>O que acontece <em>na visita.</em></h2>
              <ul className="ds-check-list">
                {service.includes.map((text) => <li key={text}><Sparkles size={16} aria-hidden="true" /> {text}</li>)}
              </ul>
            </div>
          </Reveal>
          <Reveal delay={60}>
            <div className="ds-service-block">
              <p className="ds-eyebrow"><span /> Para quem é</p>
              <h2>Ideal <em>para.</em></h2>
              <ul className="ds-check-list">
                {service.ideal.map((text) => <li key={text}><Heart size={16} aria-hidden="true" /> {text}</li>)}
              </ul>
              <p className="ds-service-note">O serviço de pet sitter não substitui consultas, diagnósticos ou procedimentos veterinários. Em caso de necessidade, você é avisado para buscar atendimento profissional.</p>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="ds-section ds-service-how">
        <div className="ds-wrap">
          <Reveal>
            <div className="ds-section-head">
              <div>
                <p className="ds-eyebrow"><span /> Como funciona</p>
                <h2>Do primeiro contato <em>ao agendamento.</em></h2>
              </div>
              <p>Quatro passos simples, sem cadastro complicado e com confirmação pelo WhatsApp.</p>
            </div>
          </Reveal>
          <ol className="ds-service-steps">
            {[
              ["Escolha o serviço e a data", "No agendamento, selecione os serviços, o dia e até 6 horários."],
              ["Preencha seus dados e a ficha do pet", "E-mail do tutor, endereço e rotina do pet ficam salvos para as próximas reservas."],
              ["Pague com Pix ou cartão", "O checkout da InfinitePay processa o pagamento; o horário fica segurado por 30 minutos."],
              ["Receba a confirmação", "A reserva é confirmada após a validação do pagamento e você acompanha pelo código."],
            ].map(([title, text], index) => <li key={title}>
              <span className="ds-service-step-number">0{index + 1}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>)}
          </ol>
        </div>
      </section>

      <section className="ds-section ds-faq" id="duvidas">
        <div className="ds-wrap ds-faq-grid">
          <Reveal className="ds-faq-copy">
            <p className="ds-eyebrow"><span /> Dúvidas frequentes</p>
            <h2>Sobre <em>{item?.title.toLowerCase()}.</em></h2>
            <p className="ds-lead-sm">Não encontrou o que procurava? <a className="ds-link-inline" href={`${WHATSAPP}?text=${encodeURIComponent(`Oi, Mariana! Tenho uma dúvida sobre ${item?.title.toLowerCase()}.`)}`} target="_blank" rel="noreferrer">Fale com a Mariana no WhatsApp</a>.</p>
          </Reveal>
          <div className="ds-faq-list">
            {service.faq.map((entry, index) => <div className={`ds-faq-item ${openFaq === index ? "is-open" : ""}`} key={entry.question}>
              <h3>
                <button type="button" aria-expanded={openFaq === index} aria-controls={`faq-${index}`} onClick={() => setOpenFaq(openFaq === index ? -1 : index)}>
                  {entry.question} <ChevronDown size={17} aria-hidden="true" />
                </button>
              </h3>
              <div className="ds-faq-answer" id={`faq-${index}`} hidden={openFaq !== index}><p>{entry.answer}</p></div>
            </div>)}
          </div>
        </div>
      </section>

      <section className="ds-section ds-service-more">
        <div className="ds-wrap">
          <Reveal>
            <div className="ds-section-head">
              <div>
                <p className="ds-eyebrow"><span /> Outros cuidados</p>
                <h2>Combine serviços <em>na mesma reserva.</em></h2>
              </div>
              <Link className="ds-link" href="/servicos">Ver todos os serviços <ArrowRight size={15} aria-hidden="true" /></Link>
            </div>
          </Reveal>
          <div className="ds-service-more-grid">
            {others.map((entry) => {
              const other = catalog.find((item) => item.id === entry.id);
              const OtherIcon = other?.icon || PawPrint;
              return <Link key={entry.slug} href={`/servicos/${entry.slug}`} className="ds-service-more-card">
                <span className="ds-service-icon"><OtherIcon size={20} aria-hidden="true" /></span>
                <h3>{other?.title}</h3>
                <p>{other?.text}</p>
                <span className="ds-service-link">Ver detalhes <ArrowUpRight size={14} aria-hidden="true" /></span>
              </Link>;
            })}
          </div>
          <Reveal>
            <div className="ds-service-cta">
              <div>
                <p className="ds-eyebrow"><span /> Pronto para reservar?</p>
                <h2>Escolha a data e <em>garanta o horário.</em></h2>
              </div>
              <div className="ds-service-cta-actions">
                <a className="ds-btn ds-btn-light" href={`/?service=${service.id}#agendamento`}>Agendar agora <ArrowUpRight size={16} aria-hidden="true" /></a>
                <Link className="ds-contact-link" href="/meus-agendamentos">Já tenho uma reserva <ArrowRight size={15} aria-hidden="true" /></Link>
              </div>
            </div>
          </Reveal>
          <Link className="ds-back" href="/servicos"><ArrowLeft size={14} aria-hidden="true" /> Todos os serviços</Link>
        </div>
      </section>
    </main>
    <SiteFooter />
  </div>;
}
