import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Camera, ClipboardCheck, Heart, Instagram, MapPin, MessageCircle, ShieldCheck, Stethoscope, X } from "lucide-react";
import { useSeo, SITE_URL } from "@/hooks/useSeo";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import Reveal from "@/components/site/Reveal";
import { catalog } from "@/lib/catalog";
import { brandHtml, useSiteContent } from "@/lib/siteContent";
import { servicesContent } from "@/lib/servicesContent";

const method = [
  { icon: MessageCircle, title: "Conversa antes da visita", text: "Entendo o temperamento do pet, os horários da casa e o que deixa o tutor tranquilo enquanto está fora." },
  { icon: ClipboardCheck, title: "Rotina registrada", text: "Alimentação, água, medicamentos, passeios e manias ficam anotados na ficha do pet para seguir exatamente o combinado." },
  { icon: Camera, title: "Atualizações reais", text: "Fotos, vídeos e recados durante o atendimento, para você acompanhar sem precisar cobrar notícias." },
  { icon: Stethoscope, title: "Olhar técnico e calmo", text: "A formação em Auxiliar Veterinária ajuda a observar sinais, seguir orientações e avisar a família quando algo merece atenção." },
];

const behindTheScenes = [
  { src: "/assets/mariana-pet-01.webp", alt: "Mariana durante um atendimento domiciliar" },
  { src: "/assets/mariana-pet-02.webp", alt: "Mariana ao lado de um pet atendido pela Diniz Sitter" },
  { src: "/assets/mariana-pet-03.webp", alt: "Registro de um dos pets cuidados pela Diniz Sitter" },
  { src: "/assets/mariana-pet-04.webp", alt: "Momento de carinho entre a Mariana e um pet" },
];

type Review = { id: string; name: string; petName?: string | null; rating: number; message: string; service?: string | null };

export default function About() {
  const content = useSiteContent();
  useSeo({
    title: "Sobre a Mariana — Diniz Sitter | Pet sitter em Osasco",
    description: "Conheça a Mariana Diniz, fundadora da Diniz Sitter: formada em Auxiliar Veterinária, apaixonada por animais e atende cães, gatos, aves e pets ornamentais em Osasco e região.",
    path: "/sobre-a-mariana",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Person",
      name: "Mariana Diniz",
      jobTitle: "Pet sitter e Auxiliar Veterinária",
      description: "Fundadora da Diniz Sitter, realiza visitas domiciliares para cães, gatos, aves e pets ornamentais em Osasco e região, com atenção individual à rotina de cada pet.",
      image: `${SITE_URL}/assets/mariana-pet-02.webp`,
      url: `${SITE_URL}/sobre-a-mariana`,
      worksFor: { "@type": "LocalBusiness", name: "Diniz Sitter", url: SITE_URL },
      knowsAbout: ["cuidado domiciliar de cães, gatos, aves e pets ornamentais", "auxiliar veterinária", "comportamento animal", "rotina alimentar", "aves e pets ornamentais"],
    },
  });

  const [reviews, setReviews] = useState<Review[]>([]);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const lightboxTrigger = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/reviews")
      .then((response) => response.ok ? response.json() : { reviews: [] })
      .then((data) => { if (active) setReviews((Array.isArray(data.reviews) ? data.reviews : []).slice(0, 3)); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (lightbox === null) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightbox(null);
      if (event.key === "ArrowRight") setLightbox((current) => current === null ? current : (current + 1) % behindTheScenes.length);
      if (event.key === "ArrowLeft") setLightbox((current) => current === null ? current : (current - 1 + behindTheScenes.length) % behindTheScenes.length);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [lightbox]);

  const closeLightbox = () => {
    setLightbox(null);
    lightboxTrigger.current?.focus();
  };

  const current = lightbox === null ? null : behindTheScenes[lightbox];

  return <div className="site-shell">
    <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
    <SiteHeader />
    <main id="conteudo">
      <section className="ds-about-hero">
        <div className="ds-wrap ds-about-hero-grid">
          <Reveal>
            <p className="ds-eyebrow"><span /> Quem cuida do seu pet</p>
            <h1 dangerouslySetInnerHTML={{ __html: brandHtml(content["about.heroTitle"]) }} />
            <p className="ds-lead">{content["about.heroSubtitle"]}</p>
            <div className="ds-hero-actions">
              <a className="ds-btn" href="/#agendamento">Agendar com a Mariana <ArrowUpRight size={16} aria-hidden="true" /></a>
              <a className="ds-btn ds-btn-ghost" href={`https://wa.me/${content["contact.whatsapp"]}`} target="_blank" rel="noreferrer"><MessageCircle size={16} aria-hidden="true" /> Falar no WhatsApp</a>
            </div>
            <ul className="ds-facts">
              <li><Stethoscope size={16} aria-hidden="true" /> Auxiliar Veterinária</li>
              <li><MapPin size={16} aria-hidden="true" /> Osasco e região</li>
              <li><Heart size={16} aria-hidden="true" /> Cuidado individual</li>
            </ul>
          </Reveal>
          <Reveal delay={80} className="ds-about-hero-photo">
            <img src="/assets/mariana-pet-02.webp" alt="Mariana, fundadora da Diniz Sitter, ao lado de um pet atendido" width={700} height={933} fetchPriority="high" decoding="async" />
          </Reveal>
        </div>
      </section>

      <section className="ds-section ds-story">
        <div className="ds-wrap ds-story-grid">
          <Reveal>
            <p className="ds-eyebrow"><span /> Minha história</p>
            <h2>Como a Diniz Sitter <em>começou.</em></h2>
          </Reveal>
          <Reveal delay={60} className="ds-story-copy">
            <p>{content["about.historyIntro"]}</p>
            <p>{content["about.historyStarted"]}</p>
            <p>{content["about.historyAnimals"]}</p>
            <p>{content["about.historyClosing"]}</p>
            <p className="ds-story-highlight">{content["about.highlight"]}</p>
          </Reveal>
        </div>
      </section>

      <section className="ds-section ds-credentials" aria-labelledby="titulo-formacao">
        <div className="ds-wrap">
          <Reveal>
            <div className="ds-section-head">
              <div>
                <p className="ds-eyebrow"><span /> Formação e credenciais</p>
                <h2 id="titulo-formacao">Preparo para cuidar <em>com segurança.</em></h2>
              </div>
              <p>Formação técnica e conhecimento da rotina veterinária para cuidar com atenção, responsabilidade e segurança.</p>
            </div>
          </Reveal>
          <div className="ds-credential-grid">
            <Reveal><article className="ds-credential-card">
              <span className="ds-credential-icon"><Stethoscope size={20} aria-hidden="true" /></span>
              <h3>{content["about.card1Title"]}</h3>
              <p>{content["about.card1Text"]}</p>
            </article></Reveal>
            <Reveal delay={60}><article className="ds-credential-card">
              <span className="ds-credential-icon"><ShieldCheck size={20} aria-hidden="true" /></span>
              <h3>{content["about.card2Title"]}</h3>
              <p>{content["about.card2Text"]}</p>
            </article></Reveal>
            <Reveal delay={120}><article className="ds-credential-card">
              <span className="ds-credential-icon"><Heart size={20} aria-hidden="true" /></span>
              <h3>{content["about.card3Title"]}</h3>
              <p>{content["about.card3Text"]}</p>
            </article></Reveal>
          </div>
          <Reveal>
            <p className="ds-credential-note"><Stethoscope size={18} aria-hidden="true" /> {content["about.legalNotice"]}</p>
          </Reveal>
        </div>
      </section>

      <section className="ds-section ds-story" aria-labelledby="titulo-cuidados">
        <div className="ds-wrap ds-story-grid">
          <Reveal>
            <p className="ds-eyebrow"><span /> O que eu cuido</p>
            <h2 id="titulo-cuidados">O que eu <em>cuido.</em></h2>
          </Reveal>
          <Reveal delay={60}>
            <ul className="ds-care-list">
              <li><Heart size={16} aria-hidden="true" /> Visitas domiciliares no horário combinado</li>
              <li><Heart size={16} aria-hidden="true" /> Alimentação e troca de água</li>
              <li><Heart size={16} aria-hidden="true" /> Higienização do ambiente do pet</li>
              <li><Heart size={16} aria-hidden="true" /> Passeios</li>
              <li><Heart size={16} aria-hidden="true" /> Outros cuidados combinados com o tutor</li>
            </ul>
          </Reveal>
        </div>
      </section>

      

      

      <section className="ds-section ds-method" id="como-cuida" aria-labelledby="titulo-metodo">
        <div className="ds-wrap">
          <Reveal>
            <div className="ds-section-head">
              <div>
                <p className="ds-eyebrow"><span /> Meu método</p>
                <h2 id="titulo-metodo">Quatro passos, <em>zero improviso.</em></h2>
              </div>
              <p>O cuidado começa muito antes da visita: começa na conversa e no registro da rotina.</p>
            </div>
          </Reveal>
          <div className="ds-method-grid" role="list">
            {method.map(({ icon: Icon, title, text }, index) => <Reveal key={title} delay={index * 55}>
              <div className="ds-method-step" role="listitem">
                <span className="ds-method-number">0{index + 1}</span>
                <span className="ds-method-icon"><Icon size={20} aria-hidden="true" /></span>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </Reveal>)}
          </div>
        </div>
      </section>

      

      <section className="ds-section ds-specialties" aria-labelledby="titulo-especialidades">
        <div className="ds-wrap ds-specialties-grid">
          <Reveal>
            <p className="ds-eyebrow"><span /> Especialidades</p>
            <h2 id="titulo-especialidades">Cuidados que <em>cabem na rotina.</em></h2>
            <p className="ds-lead-sm">Cada serviço tem valores e detalhes próprios, sempre combinados antes do atendimento.</p>
            <a className="ds-link" href="/servicos">Ver todos os serviços <ArrowRight size={15} aria-hidden="true" /></a>
          </Reveal>
          <div className="ds-specialty-list">
            {servicesContent.map((service, index) => <Reveal key={service.id} delay={index * 40}>
              <a className="ds-specialty-link" href={`/servicos/${service.slug}`}>
                <span>{catalog.find((entry) => entry.id === service.id)?.title ?? service.h1.replace(/,$/, "")}</span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </Reveal>)}
          </div>
        </div>
      </section>

      <section className="ds-section ds-backstage" aria-labelledby="titulo-bastidores">
        <div className="ds-wrap">
          <Reveal>
            <div className="ds-section-head">
              <div>
                <p className="ds-eyebrow"><span /> Bastidores</p>
                <h2 id="titulo-bastidores">Um pouco do <em>dia a dia.</em></h2>
              </div>
              <p>Registros reais de atendimentos, publicados com autorização dos tutores.</p>
            </div>
          </Reveal>
          <div className="ds-backstage-grid">
            {behindTheScenes.map((photo, index) => <Reveal key={photo.src} delay={index * 50}>
              <button type="button" className="ds-backstage-photo" onClick={(event) => { lightboxTrigger.current = event.currentTarget; setLightbox(index); }} aria-label={`Ampliar foto ${index + 1} de ${behindTheScenes.length}`}>
                <img src={photo.src} alt={photo.alt} width={700} height={933} loading="lazy" decoding="async" />
              </button>
            </Reveal>)}
          </div>
        </div>
      </section>

      <section className="ds-section ds-testimonials" aria-labelledby="titulo-depoimentos">
        <div className="ds-wrap">
          <Reveal>
            <div className="ds-section-head">
              <div>
                <p className="ds-eyebrow"><span /> Depoimentos</p>
                <h2 id="titulo-depoimentos">Quem já confiou, <em>conta.</em></h2>
              </div>
              <p>Somente relatos autorizados são publicados aqui — nada é inventado.</p>
            </div>
          </Reveal>
          {reviews.length > 0 ? <div className="ds-testimonial-grid">
            {reviews.map((review, index) => <Reveal key={review.id} delay={index * 60}>
              <figure className="ds-testimonial-card">
                <div className="ds-testimonial-stars" aria-label={`Nota ${review.rating} de 5`}>{"★".repeat(review.rating)}<span>{"★".repeat(5 - review.rating)}</span></div>
                <blockquote>{review.message}</blockquote>
                <figcaption>{review.name}{review.petName ? ` · ${review.petName}` : ""}</figcaption>
              </figure>
            </Reveal>)}
          </div> : <Reveal>
            <div className="ds-testimonial-empty">
              <p>Os primeiros depoimentos serão publicados aqui assim que forem aprovados pela Mariana.</p>
              <a className="ds-btn ds-btn-ghost" href="/avaliacoes">Ver avaliações e galeria <ArrowUpRight size={16} aria-hidden="true" /></a>
            </div>
          </Reveal>}
        </div>
      </section>

      <section className="ds-section ds-contact" id="contato">
        <div className="ds-wrap">
          <Reveal>
            <div className="ds-contact-card">
              <div>
                <p className="ds-eyebrow"><span /> Vamos cuidar juntos?</p>
                <h2>Conheça a Mariana <em>e o seu próximo pet.</em></h2>
                <p>Avulsos em Osasco e região: segunda a sexta, das 8h às 20h, e sábado, das 8h às 15h; domingo fechado. Pacotes podem incluir domingo, das 8h às 15h, conforme disponibilidade.</p>
              </div>
              <div className="ds-contact-actions">
                <a className="ds-btn ds-btn-light" href="https://wa.me/5511933753207" target="_blank" rel="noreferrer"><MessageCircle size={18} aria-hidden="true" /> WhatsApp</a>
                <a className="ds-contact-social" href="https://www.instagram.com/diniz.sitter" target="_blank" rel="noreferrer"><Instagram size={18} aria-hidden="true" /> @diniz.sitter</a>
                <a className="ds-contact-link" href="/#agendamento">Agendar atendimento <ArrowUpRight size={15} aria-hidden="true" /></a>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </main>

    {current && <div className="ds-lightbox" role="dialog" aria-modal="true" aria-label={`Foto ${(lightbox ?? 0) + 1} de ${behindTheScenes.length}`} onClick={(event) => { if (event.target === event.currentTarget) closeLightbox(); }}>
      <button ref={closeRef} type="button" className="ds-lightbox-close" onClick={closeLightbox} aria-label="Fechar foto"><X size={22} aria-hidden="true" /></button>
      <button type="button" className="ds-lightbox-nav is-prev" onClick={() => setLightbox((value) => value === null ? value : (value - 1 + behindTheScenes.length) % behindTheScenes.length)} aria-label="Foto anterior"><ArrowLeft size={22} aria-hidden="true" /></button>
      <figure className="ds-lightbox-figure">
        <img src={current.src} alt={current.alt} />
        <figcaption>{(lightbox ?? 0) + 1} de {behindTheScenes.length}</figcaption>
      </figure>
      <button type="button" className="ds-lightbox-nav is-next" onClick={() => setLightbox((value) => value === null ? value : (value + 1) % behindTheScenes.length)} aria-label="Próxima foto"><ArrowRight size={22} aria-hidden="true" /></button>
    </div>}

    <SiteFooter />
  </div>;
}
