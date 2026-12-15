import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Cookie, X } from "lucide-react";
import { getConsent, initAnalytics, setConsent } from "@/lib/analytics";

/**
 * Pedido de consentimento para estatísticas (GA4), exibido uma única vez.
 * O site funciona igual com "Só o essencial"; a escolha pode ser refeita no
 * rodapé ("Preferências de cookies").
 */
export default function ConsentBanner() {
  const [path] = useLocation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    void initAnalytics();
    if (getConsent() !== null) return;
    // Não interrompe a primeira impressão: aparece depois de um tempo ou de
    // uma rolagem, sem bloquear o botão principal do topo da página.
    const show = () => setVisible(true);
    const timer = window.setTimeout(show, 7000);
    const onScroll = () => { if (window.scrollY > 240) show(); };
    window.addEventListener("scroll", onScroll, { passive: true });
    const onChange = (event: Event) => setVisible((event as CustomEvent<string>).detail === "reset");
    window.addEventListener("ds:consent", onChange);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("ds:consent", onChange);
    };
  }, []);

  if (path.startsWith("/admin") || !visible) return null;

  const decide = (consent: "granted" | "denied") => { setConsent(consent); setVisible(false); };

  return <div className="ds-consent" role="dialog" aria-modal="false" aria-labelledby="consent-title" aria-describedby="consent-text">
    <div className="ds-consent-inner">
      <span className="ds-consent-icon" aria-hidden="true"><Cookie size={20} /></span>
      <div className="ds-consent-copy">
        <h2 id="consent-title">Cookies e estatísticas</h2>
        <p id="consent-text">Usamos apenas o essencial para o site funcionar. Se você permitir, também medimos visitas de forma anônima para melhorar o atendimento. Nada de dados pessoais é enviado. Saiba mais na <a href="/politica-de-privacidade">Política de Privacidade</a>.</p>
      </div>
      <div className="ds-consent-actions">
        <button type="button" className="ds-btn ds-btn-ghost ds-btn-sm" onClick={() => decide("denied")}>Só o essencial</button>
        <button type="button" className="ds-btn ds-btn-sm" onClick={() => decide("granted")}>Aceitar estatísticas</button>
      </div>
      <button type="button" className="ds-consent-close" onClick={() => decide("denied")} aria-label="Fechar e manter apenas o essencial"><X size={16} /></button>
    </div>
  </div>;
}
