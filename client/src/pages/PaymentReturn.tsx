import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Clock3, MessageCircle, ShieldCheck } from "lucide-react";
import { useSeo } from "@/hooks/useSeo";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";

type Booking = { code: string; petName: string; serviceLabel: string; appointmentDate: string; appointmentTimes?: string[]; appointmentTime: string; totalCents: number; pricing?: { serviceCentsPerVisit: number; travelFeeCentsPerVisit: number; visits: number } | null; status: string; paymentStatus: string };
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
    <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
    <SiteHeader />
    <main id="conteudo">
      <section className="ds-section ds-pay">
        <div className="ds-wrap ds-pay-wrap">
          <div className="ds-pay-head">
            <p className="ds-eyebrow"><span /> Retorno do checkout</p>
            <h1>Um instante, <em>estamos conferindo.</em></h1>
            <p>Esta página confirma o pagamento apenas depois de validar a transação diretamente na InfinitePay. Voltar do checkout não basta.</p>
          </div>
          <div className="ds-pay-card">
            <div className="ds-pay-card-head"><span>Status do pagamento</span><span className="ds-pay-secure"><ShieldCheck size={15} aria-hidden="true" /> ambiente seguro</span></div>
            <div className="ds-pay-body">
              {state === "loading" && <p className="ds-pay-notice"><Clock3 size={15} aria-hidden="true" /> {message}</p>}
              {state === "pending" && <p className="ds-pay-notice"><Clock3 size={15} aria-hidden="true" /> {message}</p>}
              {state === "error" && <p className="ds-pay-notice is-error">{message}</p>}
              {state === "confirmed" && <div className="ds-pay-success"><div className="ds-pay-check"><Check size={26} aria-hidden="true" /></div><h2>Reserva confirmada!</h2><p>Pagamento aprovado pela InfinitePay e horários reservados para você.</p></div>}
              {latest && <div className="ds-pay-box"><div><span>Cobrança</span><b>{money(latest.amountCents || 0)}</b></div><small>Status: {statusText(latest.status)}{latest.captureMethod ? ` · ${latest.captureMethod === "PIX" ? "Pix" : "Cartão de crédito"}` : ""}</small>{latest.transactionNsu && <small>Identificador da transação: {latest.transactionNsu}</small>}</div>}
              {booking && <div className="ds-pay-box"><div><span>Código da reserva</span><b>{booking.code}</b></div><small>{booking.petName} · {booking.serviceLabel}</small><small>{formatDate(booking.appointmentDate)} às {(booking.appointmentTimes?.length ? booking.appointmentTimes : [booking.appointmentTime]).join(", ")}</small>{booking.pricing && <><small>Serviços: {money(booking.pricing.serviceCentsPerVisit / 100)} por visita</small><small>Locomoção de ida e volta: {money(booking.pricing.travelFeeCentsPerVisit / 100)} × {booking.pricing.visits} visita(s)</small></>}<small>Guarde este código para consultar ou cancelar em Minhas reservas.</small></div>}
              <div className="ds-pay-actions">
                {state === "pending" && <button className="ds-btn ds-btn-ghost" type="button" onClick={check}><Clock3 size={15} aria-hidden="true" /> Verificar novamente</button>}
                <a className="ds-btn" href="/meus-agendamentos">Ver minhas reservas</a>
                <a className="ds-btn ds-btn-ghost" href="https://wa.me/5511933753207" target="_blank" rel="noreferrer"><MessageCircle size={15} aria-hidden="true" /> Falar com a Mariana</a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
    <SiteFooter />
  </div>;
}
