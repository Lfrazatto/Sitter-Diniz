import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useLocation } from "wouter";
import { ArrowUpRight, Clock3, Instagram, MessageCircle } from "lucide-react";
import { resetConsent } from "@/lib/analytics";

const primaryLinks = [
  { href: "/servicos", label: "Serviços", match: "/servicos" },
  { href: "/sobre-a-mariana", label: "Sobre a Mariana", match: "/sobre-a-mariana" },
  { href: "/avaliacoes", label: "Avaliações", match: "/avaliacoes" },
  { href: "/#duvidas", label: "Dúvidas", hash: "#duvidas" },
  { href: "/meus-agendamentos", label: "Minhas reservas", match: "/meus-agendamentos" },
];

const groups = [
  {
    title: "Agendar",
    links: [
      { href: "/meus-agendamentos", label: "Minhas reservas", match: "/meus-agendamentos" },
      { href: "/#duvidas", label: "Perguntas antes de agendar", hash: "#duvidas" },
    ],
  },
  {
    title: "Cuidados",
    links: [
      { href: "/servicos", label: "Todos os serviços", match: "/servicos" },
      { href: "/bairros", label: "Bairros atendidos" },
      { href: "/#como-funciona", label: "Como funciona", hash: "#como-funciona" },
    ],
  },
  {
    title: "A Mariana",
    links: [
      { href: "/sobre-a-mariana", label: "Sobre a Mariana", match: "/sobre-a-mariana" },
      { href: "/sobre-a-mariana#como-cuida", label: "Meu método" },
      { href: "/avaliacoes", label: "Avaliações e galeria", match: "/avaliacoes" },
    ],
  },
  {
    title: "Ajuda",
    links: [
      { href: "/#duvidas", label: "Dúvidas frequentes", hash: "#duvidas" },
      { href: "/#contato", label: "Contato", hash: "#contato" },
    ],
  },
];

const WHATSAPP = "https://wa.me/5511933753207";

export default function SiteHeader() {
  const [location] = useLocation();
  const onHome = location === "/";
  const target = (link: { href: string; hash?: string }) => link.hash && onHome ? link.hash : link.href;
  const bookingHref = onHome ? "#agendamento" : "/#agendamento";
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const firstLinkRef = useRef<HTMLAnchorElement>(null);
  const lastScroll = useRef(0);

  useEffect(() => {
    const update = () => {
      const y = window.scrollY;
      setScrolled(y > 40);
      // Recolhe ao descer, volta ao subir — sem mudar a altura, então sem CLS.
      setHidden(y > 220 && y > lastScroll.current + 6 && !open);
      lastScroll.current = y;
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [open]);

  useEffect(() => { setOpen(false); }, [location]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusables = () => Array.from(panelRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') || []);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusables();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    const timer = window.setTimeout(() => firstLinkRef.current?.focus(), 120);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(timer);
    };
  }, [open]);

  return <>
    <header className={`ds-header ${scrolled ? "is-scrolled" : ""} ${hidden ? "is-hidden" : ""}`}>
      <div className="ds-wrap ds-header-inner">
        <a className="ds-brand" href="/" aria-label="Diniz Sitter — página inicial">
          <img src="/logo.svg" alt="Diniz Sitter" width={188} height={48} />
        </a>
        <nav className="ds-nav" aria-label="Menu principal">
          {primaryLinks.map(link => (
            <a key={link.href} href={target(link)} className={link.match && location.startsWith(link.match) ? "is-active" : undefined} aria-current={link.match && location.startsWith(link.match) ? "page" : undefined}>{link.label}</a>
          ))}
        </nav>
        <div className="ds-header-actions">
          <a className="ds-btn ds-btn-sm ds-header-cta" href={bookingHref}>Agendar atendimento <ArrowUpRight size={15} aria-hidden="true" /></a>
          <button ref={toggleRef} type="button" className={`ds-menu-toggle ${open ? "is-open" : ""}`} aria-expanded={open} aria-controls="ds-mobile-menu" aria-label={open ? "Fechar menu" : "Abrir menu"} onClick={() => setOpen(value => !value)}>
            <span aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
    <div className={`ds-mobile ${open ? "is-open" : ""}`} id="ds-mobile-menu" aria-hidden={!open} inert={!open}>
      <div className="ds-mobile-backdrop" onClick={() => setOpen(false)} />
      <nav ref={panelRef} className="ds-mobile-panel" aria-label="Menu principal no celular">
        <div className="ds-mobile-head">
          <span className="ds-mobile-title">Menu</span>
          <button type="button" className="ds-mobile-close" onClick={() => { setOpen(false); toggleRef.current?.focus(); }} aria-label="Fechar menu">Fechar</button>
        </div>
        <a className="ds-btn ds-menu-cta" href={bookingHref} ref={firstLinkRef} onClick={() => setOpen(false)}>Agendar atendimento <ArrowUpRight size={16} aria-hidden="true" /></a>
        {groups.map((group, groupIndex) => <div className="ds-mobile-group" key={group.title}>
          <p className="ds-mobile-group-title">{group.title}</p>
          {group.links.map((link, index) => <a key={link.href + link.label} href={target(link)} style={{ "--i": groupIndex * 2 + index } as CSSProperties} onClick={() => setOpen(false)}>
            {link.label} <ArrowUpRight size={15} aria-hidden="true" />
          </a>)}
        </div>)}
        <div className="ds-mobile-foot">
          <p className="ds-mobile-hours"><Clock3 size={14} aria-hidden="true" /> Avulsos: seg–sex 8h–20h, sáb 8h–15h; domingo fechado. Pacotes podem incluir domingo 8h–15h.</p>
          <a href={`${WHATSAPP}?text=${encodeURIComponent("Oi, Mariana! Vi o site do Diniz Sitter e gostaria de saber mais sobre os atendimentos para meu pet.")}`} target="_blank" rel="noreferrer"><MessageCircle size={15} aria-hidden="true" /> WhatsApp</a>
          <a href="https://www.instagram.com/diniz.sitter" target="_blank" rel="noreferrer"><Instagram size={15} aria-hidden="true" /> @diniz.sitter</a>
          <button type="button" className="ds-mobile-consent" onClick={() => { setOpen(false); resetConsent(); }}>Preferências de cookies</button>
          <div className="ds-mobile-legal">
            <a href="/politica-de-privacidade">Política de Privacidade</a>
            <a href="/termos-de-uso">Termos de Uso</a>
          </div>
        </div>
      </nav>
    </div>
  </>;
}
