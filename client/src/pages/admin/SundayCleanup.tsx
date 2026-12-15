import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CalendarOff, Loader2, RefreshCw } from "lucide-react";

type SundayBooking = {
  code: string;
  customerName: string;
  phone: string;
  petName: string;
  serviceLabel: string;
  date: string;
  times: string[];
  totalCents: number;
  status: string;
  paymentStatus: string;
  paid: boolean;
};

type SchedulePayload = {
  bookings: SundayBooking[];
  total: number;
  paidCount: number;
  rules?: { hoursText: string; saturdaySlots: number };
  refundPolicy?: string;
  error?: string;
};

const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dateBR = (iso: string) => iso.split("-").reverse().join("/");

export default function SundayCleanup() {
  const [data, setData] = useState<SchedulePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/schedule");
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível carregar a agenda.");
      setData(payload);
      setSelected([]);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível carregar a agenda.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggle = (code: string) => setSelected((current) => current.includes(code) ? current.filter((item) => item !== code) : [...current, code]);

  async function cancelSelected() {
    if (!selected.length) return;
    const paid = data?.bookings.filter((item) => selected.includes(item.code) && item.paid).length || 0;
    const confirmation = `Cancelar ${selected.length} agendamento(s) de domingo?\n\n${paid ? `${paid} pago(s) ficarão com reembolso pendente para você processar manualmente na InfinitePay.\n\n` : ""}Os registros são preservados e cada cliente recebe o e-mail de cancelamento.\n\nCódigos: ${selected.join(", ")}`;
    if (!window.confirm(confirmation)) return;
    setWorking(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/schedule", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ codes: selected }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível cancelar.");
      setMessage(payload.message || "Agendamentos cancelados.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível cancelar.");
    } finally {
      setWorking(false);
    }
  }

  const bookings = data?.bookings || [];

  return (
    <div className="panel" style={{ marginBottom: 18 }}>
      <div className="panel-head">
        <div>
          <h3><CalendarOff size={17} aria-hidden="true" /> Domingos fechados</h3>
          <p>
            {data?.rules?.hoursText || "Segunda a sexta, das 8h às 19h · Sábado, das 8h às 15h · Domingo fechado"}
          </p>
        </div>
        <button className="outline-button" type="button" onClick={load} disabled={loading}>
          {loading ? <Loader2 size={14} className="bk-spin" /> : <RefreshCw size={14} />} Atualizar
        </button>
      </div>

      <div className="security-points" style={{ marginBottom: 12 }}>
        <span><AlertTriangle size={16} /> Reservas futuras marcadas no domingo precisam ser reorganizadas: cancele com comunicação individual.</span>
        <span>O reembolso não é automático. Reservas pagas ficam em “reembolso pendente” para processar no app da InfinitePay e registrar no painel.</span>
      </div>

      {message && <p className="bk-notice" role="status">{message}</p>}

      {loading ? (
        <p className="empty-state">Carregando reservas de domingo...</p>
      ) : bookings.length === 0 ? (
        <p className="empty-state">Nenhuma reserva futura em domingo. A agenda está de acordo com o novo horário.</p>
      ) : (
        <>
          <div className="booking-filters" style={{ marginBottom: 10 }}>
            <span>{bookings.length} reserva(s) futura(s) em domingo · {data?.paidCount || 0} paga(s)</span>
            <button className="outline-button" type="button" onClick={() => setSelected(bookings.map((item) => item.code))}>Selecionar todas</button>
            <button className="admin-primary" type="button" disabled={!selected.length || working} onClick={cancelSelected}>
              {working ? <Loader2 size={14} className="bk-spin" /> : null} Cancelar selecionadas ({selected.length})
            </button>
          </div>
          <div className="admin-bookings-list">
            {bookings.map((item) => (
              <div className="admin-booking" key={item.code}>
                <label style={{ display: "flex", gap: 12, alignItems: "flex-start", cursor: "pointer" }}>
                  <input type="checkbox" aria-label={`Selecionar ${item.code}`} checked={selected.includes(item.code)} onChange={() => toggle(item.code)} style={{ marginTop: 4 }} />
                  <span>
                    <span className="booking-code">{item.code}</span>
                    <h3>{item.petName}</h3>
                    <p>{item.customerName} · {item.phone}</p>
                    <p>{item.serviceLabel}</p>
                  </span>
                </label>
                <div className="booking-side">
                  <span className={`status ${item.paid ? "confirmed" : "pending"}`}>{item.paid ? "pago" : item.status}</span>
                  <b>{dateBR(item.date)}</b>
                  <p>{item.times.join(" · ")}</p>
                  <p>{money(item.totalCents)} · {item.paymentStatus}</p>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
