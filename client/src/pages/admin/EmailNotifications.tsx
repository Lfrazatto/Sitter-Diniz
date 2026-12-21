import { useState, type FormEvent } from "react";
import { Mail, ShieldCheck } from "lucide-react";

type EmailState = {
  config: {
    configured: boolean;
    enabled: boolean;
    from: string;
    to: string;
    environment: string;
    apiKeyConfigured?: boolean;
    gmailRelayConfigured?: boolean;
    gmailRecipient?: string;
    resendConfigured?: boolean;
  };
  stats: { total: number; pending: number; failed: number; lastUpdated?: string | null };
  events: Record<string, boolean>;
  history: { id: string; booking_code: string; event_type: string; status: string; attempts: number; subject?: string; recipient?: string; last_error?: string | null }[];
};

type Props = {
  email: EmailState | null;
  adminEmail: string;
  setAdminEmail: (value: string) => void;
  emailType: string;
  setEmailType: (value: string) => void;
  emailStatus: string;
  setEmailStatus: (value: string) => void;
  emailCode: string;
  setEmailCode: (value: string) => void;
  emailFrom: string;
  setEmailFrom: (value: string) => void;
  emailTo: string;
  setEmailTo: (value: string) => void;
  onSaveAdminEmail: (event: FormEvent) => void;
  onResendAction: (action: "connection" | "test_email") => void;
  onToggleGlobal: (enabled: boolean) => void;
  onToggleEvent: (event: string, enabled: boolean) => void;
  onRetry: (id: string) => void;
  onRefresh: () => void;
  setNotice: (value: string) => void;
};

const EVENT_LABELS: Record<string, string> = {
  new_booking: "Novo pedido de agendamento",
  payment_pending: "Pagamento pendente / em andamento",
  booking_confirmed: "Agendamento confirmado",
  payment_confirmed: "Pagamento autorizado / confirmado",
  refund_requested: "Reembolso solicitado — estorno pendente",
  payment_refunded: "Pagamento reembolsado",
  refund_reminder_24h: "Reembolso pendente há 24 horas",
  refund_reminder_72h: "Reembolso pendente há 72 horas",
  payment_failed: "Falha no pagamento",
  booking_cancelled: "Agendamento cancelado",
  booking_changed: "Agendamento alterado",
  tutor_booking_received: "Tutor: pedido recebido",
  tutor_booking_confirmed: "Tutor: reserva confirmada",
  tutor_booking_cancelled: "Tutor: reserva cancelada",
  tutor_review_invite: "Tutor: convite de avaliação",
};

export default function EmailNotificationsPanel(props: Props) {
  const [relayUrl, setRelayUrl] = useState("");
  const [relaySecret, setRelaySecret] = useState("");
  const [showRelaySecret, setShowRelaySecret] = useState(false);
  const [busy, setBusy] = useState(false);
  const relayConfigured = Boolean(props.email?.config.gmailRelayConfigured);

  function generateSecret() {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    setRelaySecret(Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join(""));
  }

  async function copySecret() {
    if (!relaySecret) return props.setNotice("Gere uma chave antes de copiá-la.");
    try {
      await navigator.clipboard.writeText(relaySecret);
      props.setNotice("Chave copiada. Cole-a nas Propriedades do script do Apps Script e mantenha-a privada.");
    } catch {
      props.setNotice("Não foi possível copiar automaticamente. Selecione e copie a chave manualmente.");
    }
  }

  async function saveRelay(event: FormEvent) {
    event.preventDefault();
    if (!relayUrl.trim() || !relaySecret.trim()) return props.setNotice("Informe o URL /exec e a chave compartilhada.");
    setBusy(true);
    try {
      const response = await fetch("/api/admin/email", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ event: "gmail_relay", url: relayUrl.trim(), secret: relaySecret.trim() }),
      });
      const data = await response.json();
      if (!response.ok) return props.setNotice(data.error || "Não foi possível salvar a ponte Gmail.");
      setRelaySecret("");
      setShowRelaySecret(false);
      props.setNotice("Ponte Gmail salva; a chave foi removida desta página. Agora faça um teste explícito de envio.");
      await props.onRefresh();
    } catch {
      props.setNotice("Não foi possível salvar a ponte Gmail agora.");
    } finally {
      setBusy(false);
    }
  }

  async function clearRelay() {
    if (!window.confirm("Desativar o envio de notificações administrativas pela ponte Gmail? As configurações e os registros do D1 serão preservados. Para revogar completamente, exclua também a implantação do Apps Script e remova a propriedade DINIZ_SITTER_RELAY_SECRET no Google.")) return;
    setBusy(true);
    try {
      const response = await fetch("/api/admin/email", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ event: "gmail_relay_clear" }),
      });
      const data = await response.json();
      if (!response.ok) return props.setNotice(data.error || "Não foi possível desativar a ponte Gmail.");
      setRelayUrl("");
      setRelaySecret("");
      setShowRelaySecret(false);
      props.setNotice("Ponte Gmail desativada. O histórico e os demais dados foram preservados.");
      await props.onRefresh();
    } catch {
      props.setNotice("Não foi possível desativar a ponte Gmail agora.");
    } finally {
      setBusy(false);
    }
  }

  async function sendGmailTest() {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "gmail_test" }),
      });
      const data = await response.json();
      props.setNotice(data.ok ? "Teste aceito pela ponte Gmail. Confira a Caixa de entrada e o Spam." : data.error || "Falha no teste pelo Gmail.");
    } catch {
      props.setNotice("Não foi possível executar o teste pelo Gmail.");
    } finally {
      setBusy(false);
    }
  }

  const runRefresh = () => window.setTimeout(props.onRefresh, 0);
  const config = props.email?.config;

  return <div className="admin-panel-page">
    <div className="page-toolbar">
      <div><span className="admin-kicker">GMAIL · NOTIFICAÇÕES DA ADMINISTRAÇÃO</span><h2>Configuração de e-mail</h2><p>Receba avisos no Gmail sem domínio próprio. A primeira instalação exige uma autorização única da sua conta Google.</p></div>
      <span className={`secure-pill ${relayConfigured ? "gateway-ok" : "gateway-pending"}`}><Mail size={15} /> {relayConfigured ? "Gmail conectado" : "configuração necessária"}</span>
    </div>

    <div className="finance-config-grid">
      <div className="finance-config-card">
        <div className="config-card-head"><span className="config-icon"><Mail size={18} /></span><div><b>Gmail gratuito · Apps Script</b><small>Destinatário fixo: {config?.gmailRecipient || "dinizsitter@gmail.com"}</small></div></div>
        <div className="config-status"><span className={relayConfigured ? "status confirmed" : "status pending"}>{relayConfigured ? "Ponte configurada" : "Aguardando instalação única"}</span></div>
        <p>O Google envia como a própria conta Gmail. Gere a chave, cole-a nas Propriedades do script e no campo abaixo. O site guarda a chave cifrada no D1 e não a devolve depois de salva.</p>
        <p><a href="https://script.google.com/home" target="_blank" rel="noreferrer">Abrir Google Apps Script</a> · Use o arquivo Code.gs e o guia de instalação fornecidos com a tarefa.</p>
        <form className="email-recipient-form" onSubmit={saveRelay}>
          <label>URL do Web App (termina em /exec)<input type="url" value={relayUrl} onChange={event => setRelayUrl(event.target.value)} placeholder="https://script.google.com/macros/s/.../exec" autoComplete="url" required /></label>
          <label>Chave compartilhada<input type={showRelaySecret ? "text" : "password"} value={relaySecret} onChange={event => setRelaySecret(event.target.value)} placeholder="Gere uma chave; não use senha pessoal" autoComplete="new-password" spellCheck={false} required /></label>
          <div className="booking-actions">
            <button className="outline-button" type="button" onClick={generateSecret} disabled={busy}>Gerar chave segura</button>
            <button className="outline-button" type="button" onClick={copySecret} disabled={!relaySecret || busy}>Copiar chave</button>
            <button className="outline-button" type="button" onClick={() => setShowRelaySecret(value => !value)} disabled={!relaySecret || busy} aria-pressed={showRelaySecret}>{showRelaySecret ? "Ocultar chave" : "Mostrar chave"}</button>
            <button className="admin-primary" type="submit" disabled={busy}>{busy ? "Salvando..." : "Salvar ponte Gmail"}</button>
          </div>
        </form>
        <div className="booking-actions">
          <button className="admin-primary" type="button" onClick={sendGmailTest} disabled={!relayConfigured || busy}>{busy ? "Aguarde..." : "Enviar teste pelo Gmail"}</button>
          {relayConfigured && <button className="outline-button" type="button" onClick={clearRelay} disabled={busy}>Desativar ponte</button>}
          <button className="outline-button" type="button" onClick={() => props.onToggleGlobal(!config?.enabled)}>{config?.enabled ? "Desativar notificações" : "Ativar notificações"}</button>
        </div>
        <small>O script limita a ponte a 80 mensagens por dia; a cota oficial atual do Apps Script para contas Gmail pessoais é 100 destinatários/dia e pode mudar.</small>
      </div>

      <div className="finance-config-card">
        <div className="config-card-head"><span className="config-icon"><ShieldCheck size={18} /></span><div><b>Resend e status do histórico</b><small>Envio para tutores continua separado</small></div></div>
        <p>Resend exige domínio verificado para envio geral. Sem domínio, a ponte Gmail atende as notificações da titular; os e-mails para tutores continuam dependendo de uma configuração Resend válida.</p>
        <p>Remetente Resend: {config?.from || "não configurado"}<br />Chave Resend: {config?.apiKeyConfigured ? "configurada (não exibida)" : "não configurada"}</p>
        {!relayConfigured && <form className="email-recipient-form" onSubmit={props.onSaveAdminEmail}>
          <label>E-mail administrativo para Resend<input type="email" value={props.adminEmail} onChange={event => props.setAdminEmail(event.target.value)} placeholder="mariana@exemplo.com" required /></label>
          <button className="outline-button" type="submit">Salvar e-mail administrativo</button>
        </form>}
        <div className="booking-actions"><button className="outline-button" type="button" onClick={() => props.onResendAction("connection")}>Testar conexão Resend</button><button className="outline-button" type="button" onClick={() => props.onResendAction("test_email")}>Teste Resend</button></div>
        <div className="email-stats"><div><b>{props.email?.stats.total || 0}</b><span>total</span></div><div><b>{props.email?.stats.pending || 0}</b><span>pendentes</span></div><div><b>{props.email?.stats.failed || 0}</b><span>falhas</span></div></div>
        <p>{props.email?.stats.lastUpdated ? `Última atualização: ${new Date(props.email.stats.lastUpdated).toLocaleString("pt-BR")}` : "Nenhum e-mail processado ainda."}</p>
      </div>
    </div>

    <div className="panel">
      <div className="panel-head"><div><h3>Eventos habilitados</h3><p>Os alertas da titular passam por Gmail quando a ponte estiver configurada. Preferências e fila permanecem no D1.</p></div></div>
      {Object.entries(EVENT_LABELS).map(([event, label]) => <label className="email-event" key={event}><span><b>{label}</b><small>Fila idempotente por agendamento e evento.</small></span><input type="checkbox" checked={props.email?.events[event] !== false} onChange={change => props.onToggleEvent(event, change.target.checked)} /></label>)}
    </div>

    <div className="panel email-history">
      <div className="booking-filters">
        <select value={props.emailType} onChange={event => { props.setEmailType(event.target.value); runRefresh(); }}><option value="">Todos os tipos</option><option value="new_booking">Novo agendamento</option><option value="booking_confirmed">Confirmado</option><option value="payment_confirmed">Pagamento autorizado</option><option value="payment_pending">Pagamento pendente</option><option value="refund_requested">Reembolso solicitado</option><option value="payment_refunded">Reembolso concluído</option><option value="payment_failed">Falha no pagamento</option><option value="refund_reminder_24h">Lembrete de reembolso 24h</option><option value="refund_reminder_72h">Lembrete de reembolso 72h</option></select>
        <select value={props.emailStatus} onChange={event => { props.setEmailStatus(event.target.value); runRefresh(); }}><option value="">Todos os status</option><option value="pending">Pendente</option><option value="accepted">Aceito</option><option value="delivered">Entregue</option><option value="failed">Falhou</option><option value="skipped">Ignorado</option></select>
        <input type="date" value={props.emailFrom} onChange={event => { props.setEmailFrom(event.target.value); runRefresh(); }} />
        <input type="date" value={props.emailTo} onChange={event => { props.setEmailTo(event.target.value); runRefresh(); }} />
        <input placeholder="Código DS-..." value={props.emailCode} onChange={event => props.setEmailCode(event.target.value.toUpperCase())} onBlur={props.onRefresh} />
      </div>
      <div className="panel-head"><div><h3>Histórico de e-mails</h3><p>O status aceito indica que o provedor recebeu o pedido de envio; confira também a pasta Spam.</p></div></div>
      {props.email?.history?.length ? props.email.history.map(item => <div className="email-history-row" key={item.id}><div><b>{item.subject || item.event_type}</b><span>{item.booking_code} · {item.recipient || "destinatário pendente"} · {item.attempts} tentativa(s)</span>{item.last_error && <small>{item.last_error}</small>}</div><span className={`status ${item.status === "accepted" || item.status === "delivered" ? "confirmed" : "pending"}`}>{item.status === "skipped" ? "Ignorado" : item.status}</span>{item.status === "failed" && <button className="outline-button" type="button" onClick={() => props.onRetry(item.id)}>Tentar novamente</button>}</div>) : <p className="empty-state">Nenhuma notificação de e-mail registrada.</p>}
    </div>
  </div>;
}
