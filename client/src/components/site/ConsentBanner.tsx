import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocation } from "wouter";
import { Cookie } from "lucide-react";
import { getConsent, initAnalytics, isConsentPanelOpen, setConsent, setConsentPanelOpen, subscribeConsentPanel } from "@/lib/analytics";

/**
 * Pedido de consentimento para estatísticas (GA4), exibido na primeira visita.
 * O site funciona igual com "Só o essencial"; a escolha pode ser refeita no
 * rodapé ("Preferências de cookies"), que reabre este mesmo painel.
 */
export default function ConsentBanner() {
  const [path] = useLocation();
  const panelOpen = useSyncExternalStore(subscribeConsentPanel, isConsentPanelOpen, () => false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const acceptRef = useRef<HTMLButtonElement>(null);
  const [consent, setConsentState] = useState(getConsent);
  const visible = panelOpen || consent === null;

  useEffect(() => {
    void initAnalytics();
    const onChange = () => setConsentState(getConsent());
    window.addEventListener("ds:consent", onChange);
    return () => window.removeEventListener("ds:consent", onChange);
  }, []);

  useEffect(() => {
    if (!visible) return;
    // O painel entra logo na primeira visita; o foco vai para "Aceitar".
    const timer = window.setTimeout(() => acceptRef.current?.focus({ preventScroll: true }), 80);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setConsent("denied");
        setConsentPanelOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const items = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button, a[href]') || []);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => { window.clearTimeout(timer); window.removeEventListener("keydown", onKey); };
  }, [visible]);

  if (path.startsWith("/admin") || !visible) return null;

  const decide = (choice: "granted" | "denied") => {
    setConsent(choice);
    setConsentState(choice);
    setConsentPanelOpen(false);
  };

  return <div className="ds-consent" role="dialog" aria-modal="true" aria-labelledby="consent-title" aria-describedby="consent-text" id="ds-consent-dialog" ref={dialogRef}>
    <div className="ds-consent-inner">
      <span className="ds-consent-icon" aria-hidden="true"><Cookie size={20} /></span>
      <div className="ds-consent-copy">
        <h2 id="consent-title">Cookies e estatísticas</h2>
        <p id="consent-text">Usamos o essencial para o site funcionar. Com sua permissão, medimos visitas de forma anônima para melhorar o atendimento — sem dados pessoais. <a href="/politica-de-privacidade#cookies" className="ds-consent-more">Saiba mais</a></p>
      </div>
      <div className="ds-consent-actions">
        <button type="button" className="ds-btn ds-btn-ghost ds-btn-sm" onClick={() => decide("denied")}>Só o essencial</button>
        <button ref={acceptRef} type="button" className="ds-btn ds-btn-sm ds-consent-accept" onClick={() => decide("granted")}>Aceitar estatísticas</button>
      </div>
    </div>
  </div>;
}
