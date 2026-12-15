import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { ArrowUpRight } from "lucide-react";

const links = [
  { href: "/servicos", label: "Serviços", match: "/servicos" },
  { href: "/avaliacoes", label: "Avaliações", match: "/avaliacoes" },
  { href: "/#sobre", label: "Sobre", hash: "#sobre" },
  { href: "/#diferenciais", label: "Diferenciais", hash: "#diferenciais" },
  { href: "/#duvidas", label: "Dúvidas", hash: "#duvidas" },
  { href: "/#contato", label: "Contato", hash: "#contato" },
  { href: "/meus-agendamentos", label: "Minhas reservas", match: "/meus-agendamentos" },
];

export default function SiteHeader() {
  const [location] = useLocation();
  const onHome = location === "/";
  const target = (link: { href: string; hash?: string }) => link.hash && onHome ? link.hash : link.href;
  const bookingHref = onHome ? "#agendamento" : "/#agendamento";
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const firstLinkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 14);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  useEffect(() => { setOpen(false); }, [location]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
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
    <header className={`ds-header ${scrolled ? "is-scrolled" : ""}`}>
      <div className="ds-wrap ds-header-inner">
        <a className="ds-brand" href="/" aria-label="Diniz Sitter — página inicial">
          <img src="/logo.svg" alt="Diniz Sitter" width={188} height={48} />
        </a>
        <nav className="ds-nav" aria-label="Menu principal">
          {links.map(link => (
            <a key={link.href} href={target(link)} className={link.match && location === link.match ? "is-active" : undefined}>{link.label}</a>
          ))}
        </nav>
        <div className="ds-header-actions">
          <a className="ds-btn ds-btn-sm" href={bookingHref}>Agendar atendimento <ArrowUpRight size={15} aria-hidden="true" /></a>
          <button ref={toggleRef} type="button" className={`ds-menu-toggle ${open ? "is-open" : ""}`} aria-expanded={open} aria-controls="ds-mobile-menu" aria-label={open ? "Fechar menu" : "Abrir menu"} onClick={() => setOpen(value => !value)}>
            <span aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
    <div className={`ds-mobile ${open ? "is-open" : ""}`} id="ds-mobile-menu" aria-hidden={!open} inert={!open}>
      <div className="ds-mobile-backdrop" onClick={() => setOpen(false)} />
      <nav className="ds-mobile-panel" aria-label="Menu principal no celular">
        {links.map((link, index) => (
          <a key={link.href} href={target(link)} ref={index === 0 ? firstLinkRef : undefined} style={{ "--i": index } as React.CSSProperties} onClick={() => setOpen(false)}>
            {link.label} <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        ))}
        <a className="ds-btn" href={bookingHref} onClick={() => setOpen(false)}>Agendar atendimento <ArrowUpRight size={15} aria-hidden="true" /></a>
        <p className="ds-mobile-note">Atendimento em Osasco e região: segunda a sexta, das 8h às 19h; sábado, das 8h às 15h. Domingo fechado. <a href="https://wa.me/5511933753207" target="_blank" rel="noreferrer">Falar no WhatsApp</a>.</p>
      </nav>
    </div>
  </>;
}
