import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Clock3, MessageCircle, ShieldCheck } from "lucide-react";
import { useSeo } from "@/hooks/useSeo";

type Booking = { code: string; petName: string; serviceLabel: string; appointmentDate: string; appointmentTimes?: string[]; appointmentTime: string; totalCents: number; status: string; paymentStatus: string };
type Transaction = { id: string; status: string; method: string; amountCents: number; transactionNsu?: string | null; captureMethod?: string | null };

const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const formatDate = (value: string) => String(value || "").split("-").reverse().join("/");
const statusText = (status: string) => ({ pending: "Aguardando pagamento", approved: "Pagamento aprovado", refused: "Pagamento recusado", expired: "Pagamento expirado", cancelled: "Pagamento cancelado", refund_pending: "Reembolso solicitado", refunded: "Reembolso concluído", review: "Em análise" }[status] || status);

export default function PaymentReturn() {
  useSeo({ title: "Confirmando pagamento — Diniz Sitter", description: "Acompanhe a confirmação do pagamento da sua reserva na Diniz Sitter.", path: "/pagamento/retorno", noindex: true });
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const token = params.get("token") || (() => { try { return window.sessionStorage.getItem("diniz_checkout_token") || ""; } catch { return ""; } })();
  const order = params.get("order") || "";
  const slug = params.get("slug") || "";
  const transaction = params.get("transaction_nsu") || "";
  const [state, setState] = useState<"loading" | "pending" | "confirmed" | "error">("loading");
  const [message, setMessage] = useState("Validando seu pagamento com a InfinitePay...");
  const [booking, setBooking] = useState<Booking | null>(null);
  const [latest, setLatest] = useState<Transaction | null>(null);
  const attempts = useRef(0);

  async function check() {
    if (!token) { setState("error"); setMessage("Não encontramos o identificador desta reserva. Abra “Minhas reservas” e informe seu WhatsApp."); return; }
    const query = new URLSearchParams({ token });
    if (order) query.set("order", order);
    if (slug) query.set("slug", slug);
    if (transaction) query.set("transaction", transaction);
    try {
      const response = await fetch(`/api/payments?${query.toString()}`);
      const data = await response.json();
      if (!response.ok) { setState("error"); setMessage(data.error || "Não foi possível consultar a reserva."); return; }
      const current = data.transactions?.[0] || null;
      setLatest(current);
      if (data.confirmed && data.booking) {
        setBooking(data.booking);
        setState("confirmed");
        setMessage("Pagamento aprovado pela InfinitePay e reserva confirmada.");
        try { window.sessionStorage.removeItem("diniz_checkout_token"); } catch { /* ignora */ }
        return;
      }
      if (data.status === "expired") { setState("error"); setMessage("O prazo desta reserva expirou. Faça um novo agendamento."); return; }
      setState("pending");
      setMessage(current?.status === "refused"
        ? "A InfinitePay não aprovou este pagamento. Você pode tentar novamente pelo agendamento."
        : "Estamos aguardando a confirmação da InfinitePay. Isso costuma levar poucos segundos.");
      attempts.current += 1;
    } catch {
      setState("pending");
      setMessage("Não conseguimos falar com o servidor agora. Vamos tentar novamente.");
    }
  }

  useEffect(() => { check(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  useEffect(() => {
    if (state !== "pending" || attempts.current >= 12) return;
    const timer = window.setTimeout(check, 5000);
    return () => window.clearTimeout(timer);
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [state, message]);

  return <div className="site-shell">
    <header className="topbar"><a className="brand" href="/" aria-label="Diniz Sitter início"><img className="brand-logo" src="/logo.svg" alt="Diniz Sitter" /></a><nav className="nav-links"><a href="/">Início</a><a href="/servicos">Serviços</a><a href="/meus-agendamentos">Minhas reservas</a></nav></header>
    <main>
      <section className="booking-section section-pad">
        <div className="booking-intro"><p className="eyebrow"><span className="eyebrow-dot" /> Retorno do checkout</p><h2>Um instante,<br /><em>estamos conferindo.</em></h2><p>Esta página confirma o pagamento apenas depois de validar a transação diretamente na InfinitePay. Voltar do checkout não basta.</p></div>
        <div className="booking-card"><div className="booking-card-head"><span>Status do pagamento</span><span className="secure-label"><ShieldCheck size={15} /> seguro</span></div>
          <div className="booking-body">
            {state === "loading" && <p className="inline-notice"><Clock3 size={14} /> {message}</p>}
            {state === "pending" && <p className="inline-notice"><Clock3 size={14} /> {message}</p>}
            {state === "error" && <p className="inline-notice error">{message}</p>}
            {state === "confirmed" && <div className="success-state"><div className="success-icon"><Check size={27} /></div><h3>Reserva confirmada!</h3><p>Pagamento aprovado pela InfinitePay e horários reservados para você.</p></div>}
            {latest && <div className="summary-box booking-confirm"><div><span>Cobrança</span><b>{money(latest.amountCents || 0)}</b></div><small>Status: {statusText(latest.status)}{latest.captureMethod ? ` · ${latest.captureMethod === "PIX" ? "Pix" : "Cartão de crédito"}` : ""}</small>{latest.transactionNsu && <small>Identificador da transação: {latest.transactionNsu}</small>}</div>}
            {booking && <div className="summary-box booking-confirm"><div><span>Código da reserva</span><b>{booking.code}</b></div><small>{booking.petName} · {booking.serviceLabel}</small><small>{formatDate(booking.appointmentDate)} às {(booking.appointmentTimes?.length ? booking.appointmentTimes : [booking.appointmentTime]).join(", ")}</small><small>Guarde este código para consultar ou cancelar em Minhas reservas.</small></div>}
            {state === "pending" && <button className="outline-button" type="button" onClick={check}><Clock3 size={14} /> Verificar novamente</button>}
            <a className="button full" href="/meus-agendamentos">Ver minhas reservas</a>
            <a className="outline-button" href="https://wa.me/5511933753207" target="_blank" rel="noreferrer"><MessageCircle size={15} /> Falar com a Mariana</a>
          </div>
        </div>
      </section>
    </main>
    <footer><div className="brand"><img className="brand-logo brand-logo-footer" src="/logo.svg" alt="Diniz Sitter" /></div><span>Feito com carinho em Osasco · 2026</span><span>© Diniz Sitter</span></footer>
  </div>;
}
