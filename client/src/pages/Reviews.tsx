import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, ChevronLeft, ChevronRight, Heart, Loader2, MessageCircle, PawPrint, Star, X } from "lucide-react";
import { useSeo } from "@/hooks/useSeo";
import { track } from "@/lib/analytics";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import Reveal from "@/components/site/Reveal";
import { catalog } from "@/lib/catalog";
import { readApiResponse } from "@/lib/booking";

type Review = { id: string; name: string; petName: string; service: string; rating: number; message: string; photoUrl: string | null; createdAt: string };
type Photo = { id: string; title: string; caption: string; imageUrl: string; alt: string };

const EMPTY_REVIEWS = "Estamos construindo nossa história com cada pet atendido. Em breve, você poderá conhecer as experiências de nossos clientes.";
const EMPTY_GALLERY = "As fotos dos nossos pequenos amigos serão publicadas aqui assim que a Mariana autorizar cada registro.";
const WHATSAPP = "https://wa.me/5511933753207";

function Stars({ value, size = 15 }: { value: number; size?: number }) {
  return <span className="rv-stars" aria-label={`${value} de 5 estrelas`}>
    {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={size} aria-hidden="true" className={star <= value ? "is-on" : ""} fill={star <= value ? "currentColor" : "none"} />)}
  </span>;
}

export default function Reviews() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const nameRef = useRef<HTMLInputElement>(null);

  // Dados estruturados só existem quando há notas reais aprovadas.
  const jsonLd = useMemo(() => {
    if (!reviews.length) return null;
    const average = reviews.reduce((total, review) => total + review.rating, 0) / reviews.length;
    return {
      "@context": "https://schema.org",
      "@type": "LocalBusiness",
      name: "Diniz Sitter",
      url: "https://pet-amor.pages.dev/avaliacoes",
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: Number(average.toFixed(1)),
        reviewCount: reviews.length,
        bestRating: 5,
        worstRating: 1,
      },
      review: reviews.slice(0, 3).map((review) => ({
        "@type": "Review",
        author: { "@type": "Person", name: review.name },
        reviewRating: { "@type": "Rating", ratingValue: review.rating, bestRating: 5 },
        reviewBody: review.message,
      })),
    };
  }, [reviews]);

  useSeo({
    title: "Avaliações e histórias — Diniz Sitter | Cuidado com cães, gatos e pequenos animais",
    description: "Histórias de carinho, confiança e cuidado de tutores que confiaram na Diniz Sitter em Osasco e região. Depoimentos e fotos reais, publicados com autorização.",
    path: "/avaliacoes",
    jsonLd,
  });
  const [loading, setLoading] = useState(true);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/reviews").then((response) => response.ok ? response.json() : { reviews: [] }),
      fetch("/api/gallery").then((response) => response.ok ? response.json() : { photos: [] }),
    ]).then(([reviewData, galleryData]) => {
      if (!active) return;
      setReviews(Array.isArray(reviewData.reviews) ? reviewData.reviews : []);
      setPhotos(Array.isArray(galleryData.photos) ? galleryData.photos : []);
    }).catch(() => undefined).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  // Lightbox: navegação por teclado, trava a rolagem e devolve o foco.
  useEffect(() => {
    if (lightbox === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightbox(null);
      if (event.key === "ArrowRight") setLightbox((current) => current === null ? null : (current + 1) % photos.length);
      if (event.key === "ArrowLeft") setLightbox((current) => current === null ? null : (current - 1 + photos.length) % photos.length);
      if (event.key !== "Tab") return;
      const items = Array.from(document.querySelectorAll<HTMLElement>(".rv-lightbox button"));
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      openerRef.current?.focus?.();
    };
  }, [lightbox, photos.length]);

  const open = (index: number, event: React.MouseEvent<HTMLElement>) => { openerRef.current = event.currentTarget; setLightbox(index); };

  const touchStart = useRef<number | null>(null);
  const onTouchStart = (event: React.TouchEvent) => { touchStart.current = event.touches[0]?.clientX ?? null; };
  const onTouchEnd = (event: React.TouchEvent) => {
    if (touchStart.current === null || !photos.length) return;
    const delta = (event.changedTouches[0]?.clientX ?? touchStart.current) - touchStart.current;
    touchStart.current = null;
    if (Math.abs(delta) < 50) return;
    setLightbox((current) => current === null ? current : (current + (delta < 0 ? 1 : -1) + photos.length) % photos.length);
  };

  // Rola até o formulário e coloca o cursor no primeiro campo.
  const shareExperience = () => {
    const target = document.getElementById("compartilhar");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    window.setTimeout(() => nameRef.current?.focus({ preventScroll: true }), reduce ? 50 : 450);
  };

  const shareButton = (label = "Compartilhar minha experiência") => <button type="button" className="ds-share-cta" onClick={shareExperience}>
    <Heart size={20} aria-hidden="true" /> {label}
  </button>;

  return <div className="site-shell">
    <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
    <SiteHeader />
    <main id="conteudo" className="ds-reviews">
      <section className="ds-services-hero">
        <div className="ds-wrap">
          <Reveal>
            <p className="ds-eyebrow"><span /> Histórias de carinho</p>
            <h1>Histórias de carinho, <em>confiança e cuidado.</em></h1>
            <p className="ds-lead">Cada pet atendido deixa uma lembrança — e cada tutor que confia na Diniz Sitter faz parte dessa história. Aqui você encontra depoimentos e fotos reais, publicados somente com autorização.</p>
            <div className="ds-hero-actions">
              <button type="button" className="ds-btn" onClick={shareExperience}>Compartilhar minha experiência <Heart size={16} aria-hidden="true" /></button>
              <a className="ds-btn ds-btn-ghost" href="/#agendamento">Agendar atendimento</a>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="ds-section" aria-labelledby="titulo-depoimentos">
        <div className="ds-wrap">
          <div className="ds-section-head">
            <div>
              <p className="ds-eyebrow"><span /> Quem já confiou</p>
              <h2 id="titulo-depoimentos">O que os tutores <em>contam.</em></h2>
            </div>
            <p>Todos os depoimentos passam por aprovação antes de aparecer. Nenhum relato é inventado e nenhuma foto é gerada por inteligência artificial.</p>
          </div>

          {loading ? <p className="ds-empty" role="status"><Loader2 size={16} className="bk-spin" aria-hidden="true" /> Carregando histórias...</p>
            : reviews.length === 0 ? <div className="ds-empty" role="status"><PawPrint size={22} aria-hidden="true" /><p>{EMPTY_REVIEWS}</p>{shareButton("Ser o primeiro a contar")}</div>
            : <div className="rv-grid">
              {reviews.map((review) => <article className="rv-card" key={review.id}>
                <Stars value={review.rating} />
                <p className="rv-message">“{review.message}”</p>
                <div className="rv-meta">
                  <span className="rv-avatar" aria-hidden="true">{review.name.charAt(0).toUpperCase()}</span>
                  <div><b>{review.name}</b><small>{review.petName} · {review.service}</small></div>
                </div>
                {review.photoUrl && <img className="rv-photo" src={review.photoUrl} alt={`Foto enviada por ${review.name}`} loading="lazy" decoding="async" width={480} height={320} />}
              </article>)}
            </div>}
        </div>
      </section>

      <section className="ds-section ds-gallery" aria-labelledby="titulo-galeria">
        <div className="ds-wrap">
          <div className="ds-section-head">
            <div>
              <p className="ds-eyebrow"><span /> Galeria</p>
              <h2 id="titulo-galeria">Momentos especiais dos <em>nossos pequenos amigos.</em></h2>
            </div>
            <p>Fotos de pets atendidos pela Mariana. Clique em uma imagem para ampliar e navegar.</p>
          </div>

          {loading ? <p className="ds-empty" role="status">Carregando fotos...</p>
            : photos.length === 0 ? <div className="ds-empty"><Camera size={22} aria-hidden="true" /><p>{EMPTY_GALLERY}</p>{shareButton()}</div>
            : <div className="rv-gallery">
              {photos.map((photo, index) => <button type="button" className="rv-gallery-item" key={photo.id} onClick={(event) => open(index, event)} aria-label={`Ampliar foto: ${photo.alt}`}>
                <img src={photo.imageUrl} alt={photo.alt} loading="lazy" decoding="async" width={480} height={480} />
                {photo.title && <span>{photo.title}</span>}
              </button>)}
            </div>}
          <div className="ds-share-block">
            <div>
              <h3>Seu pet também faz parte dessa história</h3>
              <p>Conte como foi o atendimento. A Mariana lê cada mensagem e publica só depois de aprovar.</p>
            </div>
            {shareButton()}
          </div>
        </div>
      </section>

      <section className="ds-section" id="compartilhar" aria-labelledby="titulo-compartilhar">
        <div className="ds-wrap rv-share">
          <Reveal>
            <div className="rv-share-copy">
              <p className="ds-eyebrow"><span /> Sua vez</p>
              <h2 id="titulo-compartilhar">Seu pet também faz parte <em>dessa história!</em></h2>
              <p>Conte como foi o atendimento e envie uma foto, se quiser. A Mariana lê cada mensagem e publica somente depois de aprovar — com sua autorização.</p>
              <ul className="ds-facts">
                <li><Heart size={16} aria-hidden="true" /> Depoimentos reais, sem notas inventadas</li>
                <li><Camera size={16} aria-hidden="true" /> Foto opcional, até 2 MB</li>
                <li><MessageCircle size={16} aria-hidden="true" /> Sua mensagem só aparece após aprovação</li>
              </ul>
            </div>
          </Reveal>
          <ReviewForm nameRef={nameRef} />
        </div>
      </section>
    </main>
    <SiteFooter />

    {lightbox !== null && photos[lightbox] && <div className="rv-lightbox" role="dialog" aria-modal="true" aria-label={`Foto ampliada: ${photos[lightbox].alt}`} onClick={(event) => { if (event.target === event.currentTarget) setLightbox(null); }} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <button ref={closeRef} type="button" className="rv-lightbox-close" onClick={() => setLightbox(null)} aria-label="Fechar foto"><X size={22} /></button>
      <button type="button" className="rv-lightbox-nav is-prev" onClick={() => setLightbox((current) => current === null ? null : (current - 1 + photos.length) % photos.length)} aria-label="Foto anterior"><ChevronLeft size={26} /></button>
      <figure>
        <img src={photos[lightbox].imageUrl} alt={photos[lightbox].alt} />
        <figcaption><span className="rv-lightbox-counter">{lightbox + 1} de {photos.length}</span>{photos[lightbox].title || photos[lightbox].caption || photos[lightbox].alt}</figcaption>
      </figure>
      <button type="button" className="rv-lightbox-nav is-next" onClick={() => setLightbox((current) => current === null ? null : (current + 1) % photos.length)} aria-label="Próxima foto"><ChevronRight size={26} /></button>
    </div>}
  </div>;
}

function ReviewForm({ nameRef }: { nameRef?: React.RefObject<HTMLInputElement | null> }) {
  const [form, setForm] = useState({ name: "", petName: "", service: catalog[0].title, rating: 5, message: "", bookingCode: "", website: "" });
  const [consentDisplay, setConsentDisplay] = useState(false);
  const [consentContact, setConsentContact] = useState(false);
  const [photo, setPhoto] = useState<{ dataUrl: string; name: string } | null>(null);
  const [photoError, setPhotoError] = useState("");
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function choosePhoto(file: File | undefined) {
    setPhotoError("");
    if (!file) { setPhoto(null); return; }
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { setPhotoError("Use uma foto em JPG, PNG ou WebP."); return; }
    if (file.size > 2 * 1024 * 1024) { setPhotoError("A foto deve ter no máximo 2 MB."); return; }
    const reader = new FileReader();
    reader.onload = () => setPhoto({ dataUrl: String(reader.result), name: file.name });
    reader.onerror = () => setPhotoError("Não foi possível ler a foto. Tente outra imagem.");
    reader.readAsDataURL(file);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setStatus(null);
    if (!consentDisplay) { setStatus({ tone: "error", text: "Marque a autorização para publicar o depoimento." }); return; }
    if (form.message.trim().length < 20) { setStatus({ tone: "error", text: "Conte um pouco mais: mínimo de 20 caracteres." }); return; }
    setSending(true);
    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, consentDisplay, consentContact, photo: photo?.dataUrl || null }),
      });
      const data = await readApiResponse(response);
      if (!response.ok) throw new Error(data.error || "Não foi possível enviar o depoimento.");
      setStatus({ tone: "ok", text: `${data.message}${data.photoWarning ? ` ${data.photoWarning}` : ""}` });
      track("review_submit", { rating: form.rating });
      setForm({ name: "", petName: "", service: catalog[0].title, rating: 5, message: "", bookingCode: "", website: "" });
      setConsentDisplay(false); setConsentContact(false); setPhoto(null);
      if (fileRef.current) fileRef.current.value = "";
    } catch (error) {
      setStatus({ tone: "error", text: error instanceof Error ? error.message : "Não foi possível enviar o depoimento." });
    } finally {
      setSending(false);
    }
  }

  return <form className="rv-form" onSubmit={submit} noValidate>
    <div className="rv-form-grid">
      <label>Seu nome<input ref={nameRef} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value.slice(0, 60) })} autoComplete="name" required /></label>
      <label>Nome do pet<input value={form.petName} onChange={(event) => setForm({ ...form, petName: event.target.value.slice(0, 40) })} required /></label>
      <label>Serviço
        <select value={form.service} onChange={(event) => setForm({ ...form, service: event.target.value })}>
          {catalog.map((service) => <option key={service.id} value={service.title}>{service.title}</option>)}
        </select>
      </label>
      <label>Código da reserva <span className="rv-optional">(opcional)</span><input value={form.bookingCode} onChange={(event) => setForm({ ...form, bookingCode: event.target.value.toUpperCase().slice(0, 12) })} placeholder="DS-AB12" /></label>
      <fieldset className="rv-rating">
        <legend>Nota</legend>
        <div>{[1, 2, 3, 4, 5].map((star) => <button key={star} type="button" aria-label={`${star} estrela${star > 1 ? "s" : ""}`} aria-pressed={form.rating === star} onClick={() => setForm({ ...form, rating: star })}>
          <Star size={26} aria-hidden="true" fill={star <= form.rating ? "currentColor" : "none"} className={star <= form.rating ? "is-on" : ""} />
        </button>)}</div>
      </fieldset>
      <label className="wide">Depoimento<textarea aria-invalid={form.message.length > 0 && form.message.trim().length < 20} value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value.slice(0, 800) })} rows={5} placeholder="Como foi o atendimento? O que seu pet mais gostou?" required /><small>{form.message.length}/800</small></label>
      <label className="wide rv-upload">Foto <span className="rv-optional">(opcional)</span>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => choosePhoto(event.target.files?.[0])} />
        {photo && <span className="rv-photo-preview"><img src={photo.dataUrl} alt="Prévia da foto enviada" /><button type="button" onClick={() => { setPhoto(null); if (fileRef.current) fileRef.current.value = ""; }}>Remover</button></span>}
        {photoError && <small className="rv-error" role="alert">{photoError}</small>}
      </label>
      <label className="rv-consent wide"><input type="checkbox" checked={consentDisplay} onChange={(event) => setConsentDisplay(event.target.checked)} /> Autorizo a publicação do meu depoimento (e da foto, se enviada) no site e nas redes da Diniz Sitter.</label>
      <label className="rv-consent wide"><input type="checkbox" checked={consentContact} onChange={(event) => setConsentContact(event.target.checked)} /> Autorizo que a Mariana entre em contato comigo sobre este atendimento (opcional).</label>
      <label className="rv-honeypot" aria-hidden="true">Não preencha este campo<input tabIndex={-1} autoComplete="off" value={form.website} onChange={(event) => setForm({ ...form, website: event.target.value })} /></label>
    </div>
    {status && <p className={`inline-notice ${status.tone === "error" ? "error" : ""}`} role="status">{status.text}</p>}
    <button type="submit" className="ds-btn" disabled={sending}>
      {sending ? <><Loader2 size={16} className="bk-spin" aria-hidden="true" /> Enviando...</> : <>Enviar depoimento <Heart size={16} aria-hidden="true" /></>}
    </button>
    <p className="rv-note">Seus dados são usados apenas para avaliar e publicar o depoimento. Saiba mais na <a href="/politica-de-privacidade">Política de Privacidade</a>.</p>
  </form>;
}
