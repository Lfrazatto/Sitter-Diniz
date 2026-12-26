import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowRight, ArrowUpRight, CalendarDays, Camera, ChevronDown, ClipboardCheck,
  Clock3, Heart, Instagram, MapPin, MessageCircle, PawPrint, ShieldCheck, Stethoscope,
} from "lucide-react";
import { SITE_URL, useSeo } from "@/hooks/useSeo";
import { brandHtml, useSiteContent } from "@/lib/siteContent";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import Reveal from "@/components/site/Reveal";
import CountUp from "@/components/site/CountUp";
import { catalogForPrices, money } from "@/lib/catalog";
import { useCommercialPricing, useServicePrices } from "@/lib/prices";
import { serviceSlug } from "@/lib/serviceSlugs";
import { servicesContent } from "@/lib/servicesContent";

// O wizard é o maior componente da home: só baixa quando a pessoa chega perto dele.
const BookingWizard = lazy(() => import("@/components/booking/BookingWizard"));

function DeferredBooking() {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") { setReady(true); return; }
    // Âncoras (#agendamento) e links com ?service= pedem o wizard na hora.
    if (window.location.hash === "#agendamento" || window.location.search.includes("service=")) { setReady(true); return; }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some(entry => entry.isIntersecting)) { setReady(true); observer.disconnect(); }
    }, { rootMargin: "900px 0px" });
    observer.observe(node);
    const onSelect = () => {
      setReady(true);
      window.setTimeout(() => document.getElementById("agendamento")?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    };
    window.addEventListener("ds:select-service", onSelect);
    return () => { observer.disconnect(); window.removeEventListener("ds:select-service", onSelect); };
  }, []);
  return <div ref={ref} className="ds-booking-slot">
    {ready
      ? <Suspense fallback={<p className="ds-booking-loading" role="status">Carregando agenda…</p>}><BookingWizard /></Suspense>
      : <><span id="agendamento" aria-hidden="true" /><p className="ds-booking-loading">A agenda aparece assim que você chega aqui.</p></>}
  </div>;
}



const processSteps = [
  { icon: MessageCircle, title: "Primeiro contato", text: "Você conta quem é o seu pet, a rotina e o que precisa enquanto estiver fora." },
  { icon: ClipboardCheck, title: "Rotina mapeada", text: "Alimentação, medicamentos, manias e particularidades ficam registrados na ficha do pet." },
  { icon: Camera, title: "Cuidado com atualizações", text: "A visita acontece no ambiente do pet e você recebe fotos, vídeos e recados." },
];

const featured = ["viagem", "pos", "banho", "passeios"];

const faqs = [
  ["Quais animais são atendidos?", "Cães, gatos, aves e pets ornamentais. Cada atendimento é adaptado à rotina, porte e personalidade do pet."],
  ["Como funciona a visita domiciliar?", "Você escolhe o serviço, a data e quantos horários quiser no mesmo dia. Durante cada visita, seu pet recebe os cuidados combinados e você recebe atualizações."],
  ["Posso agendar mais de um horário no mesmo dia?", "Sim. Na etapa de horário você pode marcar até 6 horários para a mesma data — por exemplo 09:00 e 17:00 — e o valor é calculado por visita."],
  ["Quando minha reserva é confirmada?", "A reserva só é gerada depois que o pagamento integral é conferido pela Mariana. Antes disso o horário fica apenas segurado por 30 minutos."],
  ["Como funciona o pagamento?", "Depois de escolher os serviços e os horários, você é levado ao checkout seguro da InfinitePay e paga com Pix ou cartão de crédito em até 12x. A reserva é confirmada automaticamente depois que o backend valida o pagamento na InfinitePay."],
  ["Posso cancelar um agendamento?", "Sim. Em Minhas reservas, informe o código da reserva e o WhatsApp usado no cadastro. Reservas feitas neste mesmo navegador aparecem automaticamente para consulta e cancelamento."],
];

export default function Home() {
  const content = useSiteContent();
  const [location] = useLocation();
  useSeo({
    title: "Diniz Sitter — Pet sitter em Osasco | Visita domiciliar e cuidado em casa",
    description: "Pet sitter em Osasco e região: visita domiciliar, banho, passeios e cuidados especiais para cães, gatos, aves e pets ornamentais. Agende online com Pix ou cartão.",
    path: "/",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "@id": `${SITE_URL}/#faq`,
      mainEntity: faqs.map(([question, answer]) => ({
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answer },
      })),
    },
  });
  const prices = useServicePrices();
  const commercial = useCommercialPricing();
  const activeCatalog = catalogForPrices(prices);
  const featuredServices = [
    ...featured.map((id) => activeCatalog.find((item) => item.id === id)).filter((item): item is (typeof activeCatalog)[number] => item !== undefined),
    ...activeCatalog.filter((item) => !featured.includes(item.id)),
  ].slice(0, 4);
  const [schedule, setSchedule] = useState({ weekdaySlots: 19, saturdaySlots: 11, weekdayClose: "20:00" });
  useEffect(() => {
    fetch("/api/settings").then(r => r.ok ? r.json() : null).then(data => {
      if (data?.schedule?.weekdaySlots) setSchedule(data.schedule);
    }).catch(() => undefined);
  }, []);
  const [openFaq, setOpenFaq] = useState(0);
  function selectService(event: React.MouseEvent<HTMLAnchorElement>, id: string) {
    if (location !== "/") return;
    event.preventDefault();
    window.dispatchEvent(new CustomEvent("ds:select-service", { detail: id }));
    window.history.replaceState(null, "", `/?service=${id}#agendamento`);
  }

  const servicePrice = (id: string) => prices.find(item => item.id === id);
  return <div className="site-shell">
    <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
    <SiteHeader />
    <main id="conteudo">
      <section className="ds-hero" id="inicio">
        <div className="ds-wrap ds-hero-grid">
          <div className="ds-hero-copy">
            <p className="ds-eyebrow"><span /> Pet sitter em Osasco e região</p>
            <h1 dangerouslySetInnerHTML={{ __html: brandHtml(content["home.heroTitle"]) }} />
            <p className="ds-lead">{content["home.heroSubtitle"]}</p>
            <div className="ds-hero-actions ds-hero-actions-home">
              <a className="ds-btn ds-btn-lg" href="#agendamento">Agendar atendimento <ArrowUpRight size={17} aria-hidden="true" /></a>
              <a className="ds-btn ds-btn-ghost ds-btn-lg" href="/servicos">Conheça nossos serviços <ArrowRight size={16} aria-hidden="true" /></a>
            </div>
            <ul className="ds-hero-meta">
              <li><ShieldCheck size={17} aria-hidden="true" /><span>Formação em<br /><b>Auxiliar Veterinária</b></span></li>
              <li><Camera size={17} aria-hidden="true" /><span>Atualizações<br /><b>durante as visitas</b></span></li>
              <li><MapPin size={17} aria-hidden="true" /><span>Osasco e região<br /><b>atendimento domiciliar</b></span></li>
            </ul>
          </div>
          <div className="ds-hero-visual">
            <div className="ds-hero-frame">
              <picture>
                <source type="image/avif" srcSet="/assets/pets-home-408.avif 408w, /assets/pets-home.avif 612w, /assets/pets-home-1024.avif 1024w, /assets/pets-home-1536.avif 1536w" sizes="(min-width: 1024px) 560px, 92vw" />
                <img src="/assets/pets-home.webp" srcSet="/assets/pets-home-408.webp 408w, /assets/pets-home.webp 612w, /assets/pets-home-1024.webp 1024w, /assets/pets-home-1536.webp 1536w" sizes="(min-width: 1024px) 560px, 92vw" alt="Cão e gato descansando em casa" width={612} height={408} loading="eager" fetchPriority="high" decoding="async" />
              </picture>
            </div>
            <div className="ds-hero-tag"><MapPin size={14} aria-hidden="true" /> Osasco · SP</div>
            <div className="ds-float-card">
              <span><PawPrint size={18} aria-hidden="true" /></span>
              <div><b>Rotina respeitada</b><small>Cada pet no seu próprio ritmo</small></div>
            </div>
          </div>
        </div>
      </section>

      <section className="ds-metrics" aria-label="Números do atendimento">
        <div className="ds-wrap ds-metrics-grid">
          <div><strong><CountUp value={activeCatalog.length} /></strong><span>serviços para escolher</span></div>
          <div><strong><CountUp value={10} /></strong><span>tipos de pets atendidos</span></div>
          <div><strong><CountUp value={schedule.weekdaySlots} /></strong><span>horários seg–sex, 8h às {schedule.weekdayClose.replace(":00", "h")}</span></div>
          <div><strong>8h–15h</strong><span>sábado, com último início às 15h</span></div>
        </div>
      </section>

      <section className="ds-section ds-services" id="servicos">
        <div className="ds-wrap">
          <Reveal>
            <div className="ds-section-head">
              <div>
                <p className="ds-eyebrow"><span /> Cuidado sob medida</p>
                <h2>Serviços para cada <em>rotina.</em></h2>
              </div>
              <p>Quatro dos cuidados mais procurados, com valores por serviço antes da locomoção. O catálogo completo e os pacotes ficam na página de serviços.</p>
            </div>
          </Reveal>
          <div className="ds-service-grid">
            {featuredServices.map((service, index) => {
              const current = servicePrice(service.id);
              const Icon = service.icon;
              const detailSlug = servicesContent.find((entry) => entry.id === service.id)?.slug || serviceSlug(service.id);
              return <Reveal key={service.id} delay={index * 60}>
                <article className="ds-service-card">
                  <div className="ds-service-top">
                    <span className="ds-service-icon"><Icon size={21} aria-hidden="true" /></span>
                    <span className="ds-service-tag">{service.category}</span>
                  </div>
                  <h3>{detailSlug ? <Link href={`/servicos/${detailSlug}`}>{service.title}</Link> : service.title}</h3>
                  <p>{service.text}</p>
                  <div className="ds-service-meta">
                    <b>{current ? money(current.priceCents) : "Consulte"}</b>
                    <span><Clock3 size={13} aria-hidden="true" /> {current ? `${current.duration} min` : "atendimento"}</span>
                  </div>
                  <a className="ds-service-link" href={`/?service=${service.id}#agendamento`} onClick={event => selectService(event, service.id)}>
                    Selecionar e agendar <ArrowUpRight size={15} aria-hidden="true" />
                  </a>
                </article>
              </Reveal>;
            })}
          </div>
          <Reveal>
            <div className="ds-service-foot">
              <p><b>Locomoção avulsa: {money(commercial.travelFeeCents)} por visita</b>, ida e volta. A taxa é cobrada uma vez por visita, mesmo com vários serviços. Nos pacotes, a locomoção já está inclusa.</p>
              <a className="ds-btn ds-btn-ghost" href="/servicos#pacotes">Ver serviços e pacotes <ArrowRight size={16} aria-hidden="true" /></a>
            </div>
          </Reveal>
        </div>
      </section>



      <section className="ds-section ds-process" id="como-funciona">
        <div className="ds-wrap">
          <Reveal>
            <div className="ds-section-head">
              <div>
                <p className="ds-eyebrow"><span /> Como funciona</p>
                <h2>Do primeiro contato <em>às atualizações.</em></h2>
              </div>
              <p>Um processo simples para deixar tudo combinado antes da primeira visita — sem pressa e sem surpresas.</p>
            </div>
          </Reveal>
          <div className="ds-process-grid" role="list">
            {processSteps.map(({ icon: Icon, title, text }, index) => <Reveal key={title} delay={index * 60}>
              <div className="ds-process-step" role="listitem">
                <span className="ds-process-number">0{index + 1}</span>
                <span className="ds-process-icon"><Icon size={20} aria-hidden="true" /></span>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </Reveal>)}
          </div>
        </div>
      </section>

      <DeferredBooking />

      <section className="ds-section ds-about ds-about-teaser" id="sobre">
        <div className="ds-wrap ds-about-teaser-grid">
          <Reveal className="ds-about-teaser-photo">
            <img src="/assets/mariana-pet-01.webp" alt="Mariana cuidando de um pet durante um atendimento" width={700} height={933} loading="lazy" decoding="async" />
          </Reveal>
          <Reveal delay={60} className="ds-about-copy">
            <p className="ds-eyebrow"><span /> Quem cuida do seu pet</p>
            <h2>Mais que cuidado. <em>Presença.</em></h2>
            <p>Eu sou a Mariana, fundadora da Diniz Sitter e formada em Auxiliar Veterinária. Meu trabalho respeita a rotina de cada animal, no ambiente onde ele já se sente seguro.</p>
            <div className="ds-about-actions">
              <a className="ds-btn" href="/sobre-a-mariana">Conhecer a Mariana <ArrowUpRight size={16} aria-hidden="true" /></a>
              <a className="ds-link" href="#agendamento">Agendar atendimento <ArrowRight size={15} aria-hidden="true" /></a>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="ds-section ds-proof" aria-labelledby="titulo-prova">
        <div className="ds-wrap ds-proof-card">
          <div>
            <p className="ds-eyebrow"><span /> Prova real</p>
            <h2 id="titulo-prova">Histórias de carinho, <em>confiança e cuidado.</em></h2>
            <p>Depoimentos e fotos de tutores são publicados só depois de autorizados pela Mariana. Nada é inventado.</p>
          </div>
          <a className="ds-btn ds-btn-ghost" href="/avaliacoes">Ver avaliações e galeria <ArrowUpRight size={16} aria-hidden="true" /></a>
        </div>
      </section>

      <section className="ds-section ds-faq" id="duvidas">
        <div className="ds-wrap ds-faq-grid">
          <Reveal className="ds-faq-copy">
            <p className="ds-eyebrow"><span /> Dúvidas frequentes</p>
            <h2>Tudo bem <em>explicadinho.</em></h2>
            <p className="ds-lead-sm">Ainda ficou alguma dúvida? <a className="ds-link-inline" href="#contato">Manda uma mensagem</a>, vou adorar ajudar.</p>
          </Reveal>
          <div className="ds-faq-list">
            {faqs.map(([question, answer], index) => <div className={`ds-faq-item ${openFaq === index ? "is-open" : ""}`} key={question}>
              <button type="button" aria-expanded={openFaq === index} onClick={() => setOpenFaq(openFaq === index ? -1 : index)}>
                <span>{question}</span><ChevronDown size={18} aria-hidden="true" />
              </button>
              <div className="ds-faq-answer" hidden={openFaq !== index}><p>{answer}</p></div>
            </div>)}
          </div>
        </div>
      </section>

      <section className="ds-section ds-contact" id="contato">
        <div className="ds-wrap">
          <Reveal>
            <div className="ds-contact-card">
              <div>
                <p className="ds-eyebrow"><span /> Vamos cuidar juntos?</p>
                <h2>Seu pet em boas mãos <em>começa aqui.</em></h2>
                <p>Avulsos em Osasco e região: segunda a sexta, das 8h às 20h, e sábado, das 8h às 15h; domingo fechado. Pacotes podem incluir domingo, das 8h às 15h, conforme disponibilidade.</p>
              </div>
              <div className="ds-contact-actions">
                <a className="ds-btn ds-btn-light" href="https://wa.me/5511933753207" target="_blank" rel="noreferrer"><MessageCircle size={18} aria-hidden="true" /> WhatsApp</a>
                <a className="ds-contact-social" href="https://www.instagram.com/diniz.sitter" target="_blank" rel="noreferrer"><Instagram size={18} aria-hidden="true" /> @diniz.sitter</a>
                <a className="ds-contact-link" href="#agendamento">Agendar atendimento <ArrowUpRight size={15} aria-hidden="true" /></a>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </main>
    <SiteFooter />
  </div>;
}
