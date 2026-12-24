import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarDays, Clock3, Loader2, Lock, MessageCircle, PawPrint, Search, ShieldCheck } from "lucide-react";
import { useSeo } from "@/hooks/useSeo";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import {
  formatDate, loadSaved, maskPhone, money, paymentStatusText, readApiResponse,
  type Booking, type SavedBooking,
} from "@/lib/booking";

const WHATSAPP = "https://wa.me/5511933753207";
const MAX_ATTEMPTS = 3;

const statusLabel = (item: Booking) => {
  if (item.status === "cancelled") return "Cancelado";
  if (item.status === "payment_review") return "Em análise";
  if (item.status === "expired") return "Pré-reserva expirada";
  if (item.status === "refused") return "Pagamento recusado";
  return item.paymentStatus === "paid" ? "Confirmado" : "Aguardando pagamento";
};

const isPending = (item: Booking) => item.status !== "cancelled" && item.status !== "expired" && item.paymentStatus !== "paid";

export default function MyBookings() {
  useSeo({
    title: "Minhas reservas — Diniz Sitter",
    description: "Consulte, acompanhe ou cancele seu agendamento na Diniz Sitter com o código da reserva e o WhatsApp usado no cadastro.",
    path: "/meus-agendamentos",
  });

  const [saved, setSaved] = useState<SavedBooking[]>([]);
  const [savedDetails, setSavedDetails] = useState<Booking[]>([]);
  const [savedLoading, setSavedLoading] = useState(true);
  const [lookup, setLookup] = useState({ code: "", phone: "" });
  const [found, setFound] = useState<Booking | null>(null);
  const [notice, setNotice] = useState<{ tone: "error" | "ok"; text: string } | null>(null);
  const [searching, setSearching] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [challenge, setChallenge] = useState({ a: 0, b: 0, answer: "" });
  const [cancelling, setCancelling] = useState("");
  const [confirmedCode, setConfirmedCode] = useState("");

  useEffect(() => {
    const stored = loadSaved();
    setSaved(stored);
    if (!stored.length) { setSavedLoading(false); return; }
    let active = true;
    Promise.all(stored.map(async (item) => {
      try {
        const response = await fetch(`/api/bookings?token=${encodeURIComponent(item.token)}`);
        if (!response.ok) return null;
        const data = await response.json();
        return data.booking ? { ...data.booking, token: item.token } as Booking : null;
      } catch { return null; }
    })).then((list) => { if (active) setSavedDetails(list.filter(Boolean) as Booking[]); }).finally(() => { if (active) setSavedLoading(false); });
    return () => { active = false; };
  }, []);

  const requiresChallenge = attempts >= MAX_ATTEMPTS;
  const challengeOk = !requiresChallenge || (challenge.answer.trim() !== "" && Number(challenge.answer) === challenge.a + challenge.b);

  function newChallenge() {
    setChallenge({ a: Math.floor(Math.random() * 8) + 2, b: Math.floor(Math.random() * 8) + 2, answer: "" });
  }

  useEffect(() => { if (requiresChallenge) newChallenge(); }, [requiresChallenge]);

  async function findBooking(event: React.FormEvent) {
    event.preventDefault();
    setNotice(null); setFound(null); setConfirmedCode("");
    if (!challengeOk) { setNotice({ tone: "error", text: "Resolva a soma para confirmar que é você." }); return; }
    setSearching(true);
    try {
      const response = await fetch(`/api/bookings?code=${encodeURIComponent(lookup.code.trim().toUpperCase())}&phone=${encodeURIComponent(lookup.phone)}`);
      const data = await readApiResponse(response);
      if (!response.ok) {
        setAttempts((current) => current + 1);
        setNotice({ tone: "error", text: response.status === 429 ? "Muitas consultas em pouco tempo. Aguarde alguns minutos e tente novamente." : data.error || "Não encontramos um agendamento com esses dados." });
        return;
      }
      setFound(data.booking);
      setAttempts(0);
      setConfirmedCode("");
      setNotice({ tone: "ok", text: "Reserva encontrada. Confira os dados abaixo." });
    } catch {
      setNotice({ tone: "error", text: "Não foi possível consultar agora. Verifique sua conexão e tente de novo." });
    } finally {
      setSearching(false);
    }
  }

  async function cancelBooking(item: Booking) {
    const paid = item.paymentStatus === "paid";
    const hours = (Date.parse(`${item.appointmentDate}T${(item.appointmentTimes?.[0] || item.appointmentTime || "08:00")}:00-03:00`) - Date.now()) / 3600000;
    const policy = hours >= 24
      ? "Faltam mais de 24 horas para o atendimento: você tem direito à devolução integral do valor pago."
      : "Faltam menos de 24 horas: conforme os Termos de Uso, pode ser cobrada uma taxa de 30% para cobrir a reserva do horário.";
    const message = `Cancelar a reserva ${item.code} (${item.petName}, ${formatDate(item.appointmentDate)} às ${(item.appointmentTimes?.length ? item.appointmentTimes : [item.appointmentTime]).join(", ")})?\n\n${policy}${paid ? "\n\nO reembolso é processado manualmente pela Mariana em até 5 dias úteis e o horário é liberado imediatamente." : ""}`;
    if (!window.confirm(message)) return;
    setCancelling(item.code);
    setNotice(null);
    try {
      const payload = item.token ? { token: item.token } : { code: item.code, phone: lookup.phone };
      const response = await fetch("/api/bookings", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const data = await readApiResponse(response);
      if (!response.ok) throw new Error(data.error || "Não foi possível cancelar a reserva.");
      const updated = data.booking as Booking;
      setFound((current) => current && current.code === item.code ? { ...current, ...updated } : current);
      setSavedDetails((current) => current.map((entry) => entry.code === item.code ? { ...entry, ...updated } : entry));
      setNotice({ tone: "ok", text: data.message || "Reserva cancelada e horário liberado." });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Não foi possível cancelar a reserva." });
    } finally {
      setCancelling("");
    }
  }

  const whatsappLink = useMemo(() => {
    const code = found?.code || lookup.code.trim().toUpperCase();
    const text = code
      ? `Oi, Mariana! Quero falar sobre a reserva ${code} do Diniz Sitter.`
      : "Oi, Mariana! Vi o site do Diniz Sitter e gostaria de saber mais sobre os atendimentos para meu pet.";
    return `${WHATSAPP}?text=${encodeURIComponent(text)}`;
  }, [found, lookup.code]);

  const card = (item: Booking) => {
    const times = item.appointmentTimes?.length ? item.appointmentTimes : [item.appointmentTime];
    const canCancel = item.status === "confirmed" || (item.status === "awaiting_payment" && item.paymentStatus !== "paid");
    return <article className="lookup-result" key={item.code} aria-label={`Reserva ${item.code}`}>
      <div className="lookup-result-head">
        <b><PawPrint size={15} aria-hidden="true" /> {item.code} · {item.petName}</b>
        <span className={`status ${item.status === "cancelled" || item.status === "expired" ? "pending" : "confirmed"}`}>{statusLabel(item)}</span>
      </div>
      <dl className="lookup-details">
        <div><dt>Serviços</dt><dd>{item.serviceLabel}</dd></div>
        <div><dt>Data</dt><dd><CalendarDays size={14} aria-hidden="true" /> {formatDate(item.appointmentDate)}</dd></div>
        <div><dt>Horários</dt><dd><Clock3 size={14} aria-hidden="true" /> {times.join(" · ")}</dd></div>
        {item.pricing && <><div><dt>Serviços por visita</dt><dd>{money(item.pricing.serviceCentsPerVisit / 100)}</dd></div><div><dt>Locomoção de ida e volta</dt><dd>{money(item.pricing.travelFeeCentsPerVisit / 100)} × {item.pricing.visits} visita(s)</dd></div></>}
        <div><dt>Valor</dt><dd>{money((item.paymentCents || item.totalCents) / 100)}</dd></div>
        <div><dt>Pagamento</dt><dd>{paymentStatusText(item.paymentStatus)}</dd></div>
      </dl>
      {item.status === "payment_review" && <small>O pagamento foi recebido, mas o horário precisa de ajuste. A Mariana vai falar com você pelo WhatsApp.</small>}
      {isPending(item) && item.status !== "cancelled" && <small>Pré-reserva válida por 30 minutos. Se o pagamento não for concluído, o horário volta para a agenda.</small>}
      {item.status === "cancelled" && <small>Reserva cancelada. O horário já está disponível para outros tutores.</small>}
      <div className="lookup-actions">
        {canCancel && <button type="button" className="outline-button" disabled={cancelling === item.code} onClick={() => cancelBooking(item)}>
          {cancelling === item.code ? <><Loader2 size={14} className="bk-spin" aria-hidden="true" /> Cancelando...</> : "Cancelar esta reserva"}
        </button>}
        <a className="outline-button" href={`${WHATSAPP}?text=${encodeURIComponent(`Oi, Mariana! Quero falar sobre a reserva ${item.code} do Diniz Sitter.`)}`} target="_blank" rel="noreferrer"><MessageCircle size={14} aria-hidden="true" /> Falar no WhatsApp</a>
      </div>
    </article>;
  };

  return <div className="site-shell">
    <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
    <SiteHeader />
    <main id="conteudo">
      <section className="ds-services-hero">
        <div className="ds-wrap">
          <p className="ds-eyebrow"><span /> Área do cliente</p>
          <h1>Minhas <em>reservas.</em></h1>
          <p className="ds-lead">Consulte o status, veja os horários e cancele quando precisar. Reservas feitas neste navegador aparecem automaticamente; em outro aparelho, use o código e o WhatsApp do cadastro.</p>
          <ul className="ds-facts">
            <li><ShieldCheck size={16} aria-hidden="true" /> Endereço e dados sensíveis ficam visíveis só para a administração</li>
            <li><Lock size={16} aria-hidden="true" /> Consulta protegida por limite de tentativas</li>
          </ul>
        </div>
      </section>

      <section className="ds-section">
        <div className="ds-wrap my-bookings">
          <div className="customer-card">
            <h2><Search size={18} aria-hidden="true" /> Consultar uma reserva</h2>
            <p>Informe o código que aparece na confirmação (ex.: DS-AB12) e o mesmo WhatsApp usado no agendamento.</p>
            <form onSubmit={findBooking} className="form-grid">
              <label>Código da reserva
                <input value={lookup.code} onChange={(event) => setLookup({ ...lookup, code: event.target.value.toUpperCase().slice(0, 12) })} placeholder="DS-AB12" autoComplete="off" required />
              </label>
              <label>WhatsApp do cadastro
                <input type="tel" inputMode="numeric" value={lookup.phone} onChange={(event) => setLookup({ ...lookup, phone: maskPhone(event.target.value) })} placeholder="(11) 99999-9999" autoComplete="tel" required />
              </label>
              {requiresChallenge && <label className="lookup-challenge">Confirme que é você: quanto é {challenge.a} + {challenge.b}?
                <input inputMode="numeric" value={challenge.answer} onChange={(event) => setChallenge({ ...challenge, answer: event.target.value.replace(/\D/g, "").slice(0, 3) })} placeholder="Resposta" required aria-describedby="lookup-challenge-hint" />
                <small id="lookup-challenge-hint">Aparece após algumas tentativas sem sucesso, para proteger as reservas.</small>
              </label>}
              <button className="button full wide" type="submit" disabled={searching}>
                {searching ? <><Loader2 size={15} className="bk-spin" aria-hidden="true" /> Consultando...</> : <>Consultar reserva <ArrowRight size={15} aria-hidden="true" /></>}
              </button>
            </form>
            {notice && <p className={`inline-notice ${notice.tone === "error" ? "error" : ""}`} role="status">{notice.text}</p>}
            {found && <div className="lookup-results"><b>Reserva encontrada</b>{card(found)}</div>}
            <p className="lookup-note">Por segurança mostramos apenas pet, serviços, data, horários, valor e situação. O endereço completo e seus dados de contato ficam restritos à administração.</p>
          </div>

          <aside className="customer-card">
            <h2>Neste navegador</h2>
            {savedLoading ? <p className="empty-state"><Loader2 size={14} className="bk-spin" /> Carregando reservas salvas...</p>
              : savedDetails.length ? <div className="lookup-results">{savedDetails.map(card)}</div>
              : <p className="empty-state">{saved.length ? "Não conseguimos carregar as reservas salvas. Consulte pelo código acima." : "Nenhuma reserva salva neste navegador. Use o código e o WhatsApp para consultar em qualquer aparelho."}</p>}
            <div className="lookup-help">
              <b>Precisa de ajuda?</b>
              <p>Fale com a Mariana pelo WhatsApp para remarcar, tirar dúvidas sobre pagamento ou informar um imprevisto.</p>
              <a className="ds-btn ds-btn-ghost" href={whatsappLink} target="_blank" rel="noreferrer"><MessageCircle size={16} aria-hidden="true" /> Falar no WhatsApp</a>
              <a className="ds-link" href="/#agendamento">Fazer um novo agendamento <ArrowRight size={14} aria-hidden="true" /></a>
            </div>
          </aside>
        </div>
      </section>
    </main>
    <SiteFooter />
  </div>;
}
