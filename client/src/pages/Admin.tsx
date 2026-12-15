import { useEffect, useState } from "react";
import { Link } from "wouter";
import { BarChart3, FileText, CalendarDays, ChevronRight, CircleDollarSign, HelpCircle, LockKeyhole, LogOut, MapPin, Mail, Menu, PawPrint, Search, Settings, ShieldCheck, Star, Users, WalletCards, X } from "lucide-react";
import { useSeo } from "@/hooks/useSeo";
import SundayCleanup from "./admin/SundayCleanup";
import ReviewsAdmin from "./admin/ReviewsAdmin";
import SiteContentAdmin from "./admin/SiteContentAdmin";

type Address = { cep: string; state: string; city: string; neighborhood: string; street: string; number: string; complement?: string; reference?: string };
type Booking = { code: string; customerName: string; phone: string; email?: string | null; petName: string; petType: string; address?: Address | null; serviceLabel: string; appointmentDate: string; appointmentTime: string; appointmentTimes?: string[]; totalCents: number; paymentCents?: number; status: string; paymentStatus: string; completedAt?: string | null; petProfile?: Record<string, string> | null };
type Gateway = { provider?: string; configured: boolean; handleConfigured?: boolean; apiKeyConfigured?: boolean; optionsEnabled?: boolean; environment?: string; webhookConfigured?: boolean; baseUrl?: string; siteUrl?: string; webhookUrl?: string };
type PixSettings = { pixConfigured: boolean; pixKeyMasked: string; pixKeyType: string; receiverName: string; city: string; pixConfirmedAt?: string | null; gateway?: Gateway };
type Service = { id: string; title: string; priceCents: number; duration: number };
type Transaction = { id: string; bookingCode: string; customerName: string; serviceLabel: string; appointmentDate: string; provider: string; method: string; installments: number; amountCents: number; status: string; orderNsu?: string; transactionNsu?: string | null; captureMethod?: string | null; confirmationMode?: string | null; refundStatus?: string | null; refundRequestedAt?: string | null; refundedAt?: string | null; createdAt: string; updatedAt?: string };
type Check = { id: string; label: string; ok: boolean; detail: string };
type Diagnosis = { title?: string; message?: string; action?: string; code?: string; status?: number } | null;
type GatewayTest = {
  status: string;
  ok?: boolean;
  message?: string;
  provider?: string;
  baseUrl?: string;
  siteUrl?: string;
  handle?: string | null;
  apiKeyConfigured?: boolean;
  optionsEnabled?: boolean;
  testedAt?: string;
  note?: string;
  checks?: Check[];
  diagnosis?: Diagnosis;
};
type Overview = { counts: { today: number; upcoming: number; pending: number; confirmed: number; cancelled: number; refunds: number; failed: number; customers: number }; totals: { receivedCents: number; estimatedCents: number; pendingCents: number }; popularServices: { label: string; count: number; cents: number }[]; activities: { id: string; type: string; bookingCode?: string; createdAt: string }[] };
type PaymentStats = { pending: number; approved: number; failed: number; review: number; refunds: number; approvedCents: number };
type Client = { phone: string; name: string; bookingCount: number; lastCreatedAt: string; paidCents: number; pets: string[] };
type EmailState = { config: { configured: boolean; enabled: boolean; from: string; to: string; environment: string; apiKeyConfigured?: boolean }; stats: { total: number; pending: number; failed: number; lastUpdated?: string | null }; events: Record<string, boolean>; history: { id: string; booking_code: string; event_type: string; status: string; attempts: number; subject?: string; recipient?: string; last_error?: string | null }[] };

const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const formatDate = (value: string) => String(value || "").split("-").reverse().join("/");
const statusText = (status: string) => ({ pending: "Aguardando pagamento", approved: "Pagamento aprovado", refused: "Pagamento recusado", expired: "Pagamento expirado", cancelled: "Pagamento cancelado", refund_pending: "Reembolso solicitado", refunded: "Reembolso concluído", review: "Em análise", error: "Erro na criação" }[status] || status);
const timesOf = (item: Booking) => (item.appointmentTimes?.length ? item.appointmentTimes : [item.appointmentTime]).join(", ");

export default function Admin() {
  useSeo({ title: "Painel administrativo — Diniz Sitter", description: "Área restrita de gestão da Diniz Sitter.", path: "/admin", noindex: true });
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [totpRequired, setTotpRequired] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [tab, setTab] = useState("visao");
  const [menu, setMenu] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [pix, setPix] = useState<PixSettings>({ pixConfigured: false, pixKeyMasked: "", pixKeyType: "EVP", receiverName: "MARIANA", city: "OSASCO" });
  const [services, setServices] = useState<Service[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [paymentStats, setPaymentStats] = useState<PaymentStats | null>(null);
  const [notice, setNotice] = useState("");
  const [gatewayTest, setGatewayTest] = useState<GatewayTest | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [bookingSearch, setBookingSearch] = useState("");
  const [bookingStatus, setBookingStatus] = useState("all");
  const [email, setEmail] = useState<EmailState | null>(null);
  const [emailType, setEmailType] = useState("");
  const [emailStatus, setEmailStatus] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [emailFrom, setEmailFrom] = useState("");
  const [emailTo, setEmailTo] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [manual, setManual] = useState({ code: "", method: "infinite_tap", amount: "", transactionId: "", note: "" });
  const [tapForm, setTapForm] = useState({ code: "", method: "credit", installments: 1 });
  const [tapResult, setTapResult] = useState<{ deeplink: string; orderId: string; message: string } | null>(null);

  const loadAdmin = async () => {
    const session = await fetch("/api/admin/login");
    const sessionData = await session.json();
    setAuthenticated(Boolean(sessionData.authenticated));
    if (sessionData.authenticated) {
      const [bookingResponse, pixResponse, paymentResponse, overviewResponse, clientsResponse, emailResponse] = await Promise.all([fetch("/api/admin/bookings"), fetch("/api/admin/settings"), fetch("/api/admin/payments"), fetch("/api/admin/overview"), fetch("/api/admin/clients"), fetch("/api/admin/email")]);
      if (bookingResponse.ok) setBookings((await bookingResponse.json()).bookings || []);
      if (pixResponse.ok) { const settings = await pixResponse.json(); setPix(settings); setServices(settings.services || []); }
      if (paymentResponse.ok) { const paymentData = await paymentResponse.json(); setTransactions(paymentData.transactions || []); setPaymentStats(paymentData.stats || null); }
      if (overviewResponse.ok) setOverview(await overviewResponse.json());
      if (clientsResponse.ok) setClients((await clientsResponse.json()).clients || []);
      if (emailResponse.ok) { const emailData = await emailResponse.json(); setEmail(emailData); setAdminEmail(emailData.config?.to || ""); }
    }
  };
  useEffect(() => { loadAdmin().catch(() => setAuthenticated(false)); }, []);

  async function login(event: React.FormEvent) {
    event.preventDefault(); setLoginError("");
    const response = await fetch("/api/admin/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password, code: totpCode }) });
    const data = await response.json();
    if (!response.ok) { if (data.totpRequired) setTotpRequired(true); return setLoginError(data.error || "Não foi possível entrar."); }
    setPassword(""); setTotpCode(""); setAuthenticated(true); await loadAdmin();
  }
  async function logout() { await fetch("/api/admin/login", { method: "DELETE" }); setAuthenticated(false); }
  async function bookingAction(code: string, action: "cancel" | "delete" | "mark_paid" | "mark_completed") {
    if (action === "delete" && !window.confirm("Apagar este agendamento permanentemente? Essa ação não pode ser desfeita.")) return;
    const response = await fetch("/api/admin/bookings", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, action }) });
    const data = await response.json();
    if (!response.ok) return setNotice(data.error || "Não foi possível atualizar a reserva.");
    if (action === "delete") { setBookings(current => current.filter(item => item.code !== code)); setNotice("Agendamento apagado permanentemente."); }
    else { setBookings(current => current.map(item => item.code === code ? data.booking : item)); setNotice(action === "cancel" ? (data.message || "Agendamento cancelado.") : action === "mark_completed" ? (data.message || "Atendimento concluído.") : (data.message || "Pagamento confirmado manualmente e registrado na auditoria.")); }
  }
  async function saveServices(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/admin/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ services }) });
    const data = await response.json();
    if (!response.ok) return setNotice(data.error || "Não foi possível salvar os valores.");
    setServices(data.services || services); setNotice("Valores dos serviços salvos com sucesso.");
  }
  async function testGateway() {
    setGatewayTest({ status: "testing", message: "Conferindo a configuração da InfinitePay..." });
    try {
      const response = await fetch("/api/admin/payments", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "diagnostics" }) });
      const data = await response.json();
      setGatewayTest(data);
      setNotice(data.ok ? "Configuração da InfinitePay verificada pelo backend." : "Ainda falta configuração para criar links de pagamento. Veja o diagnóstico abaixo.");
    } catch {
      setGatewayTest({ status: "failed", message: "Não foi possível executar a verificação agora." });
    }
  }

  async function registerManualPayment(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/admin/payments", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "manual_payment", code: manual.code.trim().toUpperCase(), method: manual.method, amountCents: manual.amount ? Math.round(Number(manual.amount) * 100) : undefined, transactionId: manual.transactionId, note: manual.note }) });
    const data = await response.json();
    if (!response.ok) return setNotice(data.error || "Não foi possível registrar o pagamento.");
    setBookings(current => current.map(item => item.code === data.booking?.code ? data.booking : item));
    setManual({ code: "", method: "infinite_tap", amount: "", transactionId: "", note: "" });
    setNotice(data.message || "Pagamento presencial registrado.");
    const refreshed = await fetch("/api/admin/payments");
    if (refreshed.ok) { const refreshedData = await refreshed.json(); setTransactions(refreshedData.transactions || []); setPaymentStats(refreshedData.stats || null); }
  }

  async function generateTapLink(event: React.FormEvent) {
    event.preventDefault();
    setTapResult(null);
    const response = await fetch("/api/admin/payments", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "tap_link", code: tapForm.code.trim().toUpperCase(), method: tapForm.method, installments: tapForm.installments }) });
    const data = await response.json();
    if (!response.ok) return setNotice(data.error || "Não foi possível gerar o link do InfiniteTap.");
    setTapResult(data);
    setNotice("Link do InfiniteTap gerado. A venda só entra como paga depois da confirmação administrativa.");
  }

  async function refundAction(code: string, action: "refund_request" | "refund_complete") {
    const response = await fetch("/api/admin/payments", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, code }) });
    const data = await response.json();
    if (!response.ok) return setNotice(data.error || "Não foi possível atualizar o reembolso.");
    setNotice(data.message || "Reembolso atualizado.");
    const refreshed = await fetch("/api/admin/payments");
    if (refreshed.ok) { const refreshedData = await refreshed.json(); setTransactions(refreshedData.transactions || []); setPaymentStats(refreshedData.stats || null); }
    const bookingsRefreshed = await fetch("/api/admin/bookings");
    if (bookingsRefreshed.ok) setBookings((await bookingsRefreshed.json()).bookings || []);
  }

  async function refreshEmail() {
    const query = new URLSearchParams();
    if (emailType) query.set("type", emailType);
    if (emailStatus) query.set("status", emailStatus);
    if (emailCode.trim()) query.set("code", emailCode.trim());
    if (emailFrom) query.set("from", emailFrom);
    if (emailTo) query.set("to", emailTo);
    const response = await fetch(`/api/admin/email?${query.toString()}`);
    if (response.ok) setEmail(await response.json());
  }
  async function toggleEmailGlobal(enabled: boolean) {
    const response = await fetch("/api/admin/email", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ event: "global", enabled }) });
    if (!response.ok) return setNotice("Não foi possível alterar o envio de e-mails.");
    setEmail(current => current ? { ...current, config: { ...current.config, enabled } } : current);
    setNotice(enabled ? "Notificações por e-mail ativadas." : "Notificações por e-mail desativadas.");
  }
  async function saveAdminEmail(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/admin/email", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ event: "recipient", email: adminEmail }) });
    const data = await response.json();
    if (!response.ok) return setNotice(data.error || "Não foi possível salvar o e-mail administrativo.");
    setEmail(current => current ? { ...current, config: { ...current.config, to: data.email, configured: Boolean(current.config.apiKeyConfigured && current.config.from && data.email) } } : current);
    setNotice("E-mail administrativo salvo. As próximas notificações usarão este endereço.");
  }
  async function emailAction(action: "connection" | "test_email") {
    const response = await fetch("/api/admin/email", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) });
    const data = await response.json();
    setNotice(data.ok ? (action === "connection" ? "Conexão com o Resend validada pelo backend." : "E-mail de teste aceito pelo Resend.") : data.error || "A operação de e-mail falhou.");
  }
  async function toggleEmailEvent(event: string, enabled: boolean) {
    const response = await fetch("/api/admin/email", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ event, enabled }) });
    if (!response.ok) return setNotice("Não foi possível salvar este evento.");
    setEmail(current => current ? { ...current, events: { ...current.events, [event]: enabled } } : current);
  }
  async function retryEmail(id: string) {
    const response = await fetch("/api/admin/email", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "retry", id }) });
    const data = await response.json();
    setNotice(data.ok ? "Nova tentativa registrada." : data.error || "Não foi possível tentar novamente.");
    if (data.ok) { const refreshed = await fetch("/api/admin/email"); if (refreshed.ok) setEmail(await refreshed.json()); }
  }

  if (authenticated === null) return <div className="admin-login"><div className="login-card"><span className="brand-mark"><PawPrint size={20} /></span><p className="eyebrow">Diniz Sitter</p><h1>Área da Mariana</h1><p>Entre para gerenciar agendamentos e pagamentos.</p><div className="loading-line" /></div></div>;
  if (!authenticated) return <div className="admin-login"><form className="login-card" onSubmit={login}><span className="brand-mark"><LockKeyhole size={20} /></span><p className="eyebrow">Painel protegido</p><h1>Entrar no admin</h1><p>Somente a Mariana deve acessar esta área.</p><label>Senha<input type="password" autoFocus value={password} onChange={e => setPassword(e.target.value)} required /></label>
      {totpRequired && <label>Código do autenticador (2FA)<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={totpCode} onChange={e => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" required /></label>}
      {loginError && <div className="inline-notice error">{loginError}</div>}<button className="button full" type="submit">Entrar <ChevronRight size={16} /></button><Link href="/" className="back-site">← Voltar ao site</Link></form></div>;

  const nav = [{ id: "visao", icon: BarChart3, label: "Visão geral" }, { id: "agenda", icon: CalendarDays, label: "Agenda" }, { id: "agendamentos", icon: CalendarDays, label: "Agendamentos" }, { id: "clientes", icon: Users, label: "Clientes" }, { id: "avaliacoes", icon: Star, label: "Avaliações" }, { id: "servicos", icon: PawPrint, label: "Serviços e valores" }, { id: "financeiro", icon: WalletCards, label: "Financeiro" }, { id: "pix", icon: Settings, label: "Configurações" }, { id: "email", icon: Mail, label: "Configuração de e-mail" }, { id: "conteudo", icon: FileText, label: "Conteúdo do site" }, { id: "ajuda", icon: HelpCircle, label: "Ajuda e suporte" }];
  const activeBookings = bookings.filter(item => item.status === "confirmed" || item.status === "payment_review");
  const awaiting = bookings.filter(item => item.status === "awaiting_payment");
  const paidCents = (item: Booking) => item.paymentCents ?? item.totalCents;
  const filteredBookings = bookings.filter(item => {
    const query = bookingSearch.trim().toLowerCase();
    const matchesSearch = !query || [item.code, item.customerName, item.phone, item.petName, item.serviceLabel].join(" ").toLowerCase().includes(query);
    const matchesStatus = bookingStatus === "all" || item.status === bookingStatus || item.paymentStatus === bookingStatus;
    return matchesSearch && matchesStatus;
  });
  return <div className="admin-shell"><aside className={menu ? "admin-sidebar open" : "admin-sidebar"}><div className="admin-brand"><span className="brand-mark"><PawPrint size={18} /></span><span>Diniz <b>Sitter</b></span><small>PAINEL DA MARIANA</small></div><div className="admin-user"><div className="user-avatar">MA</div><div><b>Mariana</b><span>Administradora</span></div></div><nav>{nav.map(item => { const Icon = item.icon; return <button className={tab === item.id ? "side-link active" : "side-link"} key={item.id} onClick={() => { setTab(item.id); setMenu(false); }}><Icon size={18} /> {item.label}{item.id === "agenda" && activeBookings.length > 0 && <em>{activeBookings.length}</em>}</button>; })}</nav><div className="sidebar-bottom"><Link href="/"><ChevronRight size={16} /> Ver site público</Link><button onClick={logout}><LogOut size={16} /> Sair</button></div></aside><div className="admin-content"><header className="admin-header"><button className="admin-menu" onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</button><div><span className="admin-kicker">PAINEL SEGURO · DINIZ SITTER</span><h1>{nav.find(item => item.id === tab)?.label}</h1></div><div className="admin-header-actions"><span className="live-dot" /> Online <div className="admin-avatar">MA</div></div></header>{notice && <div className="admin-notice">{notice}<button onClick={() => setNotice("")}>×</button></div>}
    {tab === "visao" && <><div className="welcome-row"><div><h2>Bom dia, Mariana <span>✦</span></h2><p>Resumo atualizado com os dados reais do seu negócio.</p></div><button className="admin-primary" onClick={() => setTab("agenda")}><CalendarDays size={16} /> Ver agenda</button></div><div className="metric-grid"><div className="metric-card"><span>Atendimentos hoje</span><b>{overview?.counts.today ?? activeBookings.filter(item => item.appointmentDate === new Date().toISOString().slice(0, 10)).length}</b><small>{overview?.counts.upcoming ?? 0} próximos atendimentos</small><CalendarDays /></div><div className="metric-card"><span>Recebido no mês</span><b>{money(overview?.totals.receivedCents ?? 0)}</b><small>Somente pagamentos aprovados</small><CircleDollarSign /></div><div className="metric-card"><span>Pagamentos pendentes</span><b>{overview?.counts.pending ?? awaiting.length}</b><small>{money(overview?.totals.pendingCents ?? 0)} em pré-reservas</small><WalletCards /></div><div className="metric-card"><span>Clientes cadastrados</span><b>{overview?.counts.customers ?? clients.length}</b><small>{overview?.counts.confirmed ?? activeBookings.length} reservas confirmadas</small><Users /></div><div className="metric-card"><span>Pagamentos com falha</span><b>{overview?.counts.failed ?? 0}</b><small>recusados ou expirados</small><CircleDollarSign /></div><div className="metric-card"><span>Reembolsos pendentes</span><b>{overview?.counts.refunds ?? 0}</b><small>devolução manual na InfinitePay</small><WalletCards /></div></div><div className="dashboard-grid"><div className="panel appointments"><div className="panel-head"><div><h3>Próximos atendimentos</h3><p>Reservas confirmadas</p></div><button onClick={() => setTab("agenda")}>Ver agenda completa <ChevronRight size={15} /></button></div>{activeBookings.length === 0 && <p className="empty-state">Ainda não há reservas confirmadas.</p>}{activeBookings.slice(0, 8).map(item => <div className="appointment-row" key={item.code}><b>{item.appointmentTime}</b><div className="pet-avatar pink">{item.petName[0]}</div><div className="appointment-main"><b>{item.petName} · {item.code}</b><span>{item.serviceLabel} · {item.customerName} · {timesOf(item)}</span></div><span className={item.status === "payment_review" ? "status pending" : "status confirmed"}>{item.status === "payment_review" ? "Em análise" : "Pago"}</span></div>)}</div><div className="panel quick-panel"><div className="panel-head"><div><h3>Serviços mais procurados</h3><p>Reservas confirmadas</p></div></div>{(overview?.popularServices || []).length === 0 ? <p className="empty-state">Ainda não há dados suficientes.</p> : overview?.popularServices.map(item => <div className="activity-row" key={item.label}><span>{item.label}</span><b>{item.count} atendimento(s)</b></div>)}<button className="quick-action" onClick={() => setTab("financeiro")}><span className="quick-icon"><ShieldCheck size={18} /></span><span><b>Validar integração</b><small>Checklist da InfinitePay pelo backend</small></span><ChevronRight size={17} /></button></div></div><div className="panel recent-activity"><div className="panel-head"><div><h3>Atividade recente</h3><p>Ações registradas pelo sistema</p></div></div>{(overview?.activities || []).length === 0 ? <p className="empty-state">Nenhuma atividade administrativa registrada.</p> : overview?.activities.map(item => <div className="activity-row" key={item.id}><span>{item.type.replaceAll("_", " ")}{item.bookingCode ? ` · ${item.bookingCode}` : ""}</span><small>{new Date(item.createdAt).toLocaleString("pt-BR")}</small></div>)}</div></>}
    {tab === "agenda" && <SundayCleanup />}
    {tab === "avaliacoes" && <ReviewsAdmin />}
    {tab === "conteudo" && <SiteContentAdmin />}
    {(tab === "agenda" || tab === "agendamentos") && <div className="admin-panel-page"><div className="page-toolbar"><div><h2>{tab === "agenda" ? "Agenda" : "Todos os agendamentos"}</h2><p>Use a busca e o filtro para encontrar rapidamente cada atendimento.</p></div></div><div className="booking-filters"><label><Search size={15} /><input placeholder="Buscar cliente, pet, telefone ou código" value={bookingSearch} onChange={e => setBookingSearch(e.target.value)} /></label><select value={bookingStatus} onChange={e => setBookingStatus(e.target.value)}><option value="all">Todos os status</option><option value="confirmed">Confirmados</option><option value="awaiting_payment">Aguardando pagamento</option><option value="payment_review">Em análise</option><option value="expired">Expirados</option><option value="cancelled">Cancelados</option><option value="refund_pending">Reembolso solicitado</option><option value="refused">Pagamento recusado</option></select></div><div className="admin-bookings-list">{filteredBookings.length === 0 && <p className="empty-state">Nenhum agendamento encontrado com esses filtros.</p>}{filteredBookings.map(item => <article className="admin-booking" key={item.code}><div><span className="booking-code">{item.code}</span><h3>{item.petName} · {item.petType}</h3><p>{item.customerName} · {item.phone}</p><p>{item.serviceLabel} · {formatDate(item.appointmentDate)} às {timesOf(item)}</p>{item.address && <div className="booking-address"><MapPin size={14} /><span><b>Local:</b> {item.address.street}, {item.address.number}{item.address.complement ? ` · ${item.address.complement}` : ""} · {item.address.neighborhood} · {item.address.city}/{item.address.state} · CEP {item.address.cep}{item.address.reference ? ` · Ref.: ${item.address.reference}` : ""}</span></div>}</div><div className="booking-side"><b>{money(paidCents(item))}</b><span className={`status ${item.status === "cancelled" ? "pending" : item.status === "confirmed" ? "confirmed" : "pending"}`}>{item.status === "cancelled" ? "Cancelado" : item.status === "confirmed" ? "Confirmado" : item.status === "payment_review" ? "Em análise" : item.status === "expired" ? "Expirado" : "Aguardando pagamento"}</span><div className="booking-actions">{item.status === "awaiting_payment" && <button className="outline-button" onClick={() => bookingAction(item.code, "mark_paid")}>Confirmar pagamento</button>}{item.status === "confirmed" && !item.completedAt && <button className="outline-button" onClick={() => bookingAction(item.code, "mark_completed")}>Concluir atendimento</button>}{item.status === "confirmed" && <button className="outline-button" onClick={() => bookingAction(item.code, "mark_paid")}>Marcar como pago</button>}{item.status !== "cancelled" && <button className="danger-button" onClick={() => bookingAction(item.code, "cancel")}>Cancelar</button>}<button className="delete-button" onClick={() => bookingAction(item.code, "delete")}>Apagar</button></div></div></article>)}</div></div>}
    {tab === "clientes" && <div className="admin-panel-page"><div className="page-toolbar"><div><h2>Clientes</h2><p>Cadastro consolidado a partir dos agendamentos reais. O telefone identifica cada cliente.</p></div><span className="secure-pill"><Users size={15} /> {clients.length} cadastro(s)</span></div><div className="booking-filters"><label><Search size={15} /><input placeholder="Buscar por nome ou telefone" value={bookingSearch} onChange={e => setBookingSearch(e.target.value)} /></label></div><div className="client-grid">{clients.filter(item => !bookingSearch.trim() || `${item.name} ${item.phone}`.toLowerCase().includes(bookingSearch.toLowerCase())).map(client => <article className="client-card" key={client.phone}><div className="client-card-head"><div className="pet-avatar pink">{client.name?.[0] || "C"}</div><div><h3>{client.name}</h3><p>{client.phone}</p></div></div><div className="client-card-stats"><span><b>{client.bookingCount}</b> agendamento(s)</span><span><b>{money(client.paidCents)}</b> pagos</span></div><small>Pets: {client.pets.join(", ") || "não informado"}</small></article>)}{clients.length === 0 && <p className="empty-state">Os clientes aparecerão aqui depois do primeiro agendamento.</p>}</div></div>}
    {tab === "ajuda" && <div className="admin-panel-page"><div className="page-toolbar"><div><h2>Ajuda e suporte</h2><p>Orientações rápidas para operar o painel com segurança.</p></div></div><div className="help-grid"><article className="panel"><HelpCircle size={22} color="var(--wine)" /><h3>Quando uma reserva existe?</h3><p>A reserva só é gerada depois que o pagamento é aprovado pela InfinitePay (ou confirmado manualmente pela administração). Antes disso, o horário fica temporariamente segurado por 30 minutos.</p></article><article className="panel"><ShieldCheck size={22} color="var(--green)" /><h3>Como conferir a InfinitePay?</h3><p>Abra Financeiro e clique em “Verificar configuração”. O teste é feito no backend e mostra handle, API Key, webhook e checklist, sem exibir a chave.</p></article><article className="panel"><WalletCards size={22} color="var(--wine)" /><h3>Pagamento presencial</h3><p>Use “Registrar pagamento presencial” para dinheiro, Pix na hora ou cartão na maquininha. O lançamento fica marcado como confirmação administrativa, separado da confirmação automática da operadora.</p></article><article className="panel"><Settings size={22} color="var(--wine)" /><h3>Reembolsos</h3><p>A InfinitePay não estorna pela API: faça o estorno no App ou na Conta Web e depois clique em “Concluir reembolso” no histórico de transações.</p></article></div></div>}
    {tab === "financeiro" && <div className="admin-panel-page">
      <div className="page-toolbar"><div><span className="admin-kicker">CENTRAL FINANCEIRA</span><h2>Financeiro e pagamentos</h2><p>Pagamentos online pelo Checkout Integrado da InfinitePay (Pix ou cartão em até 12x) e lançamentos presenciais (InfiniteTap, dinheiro, Pix manual) registrados pela administração.</p></div><span className={`secure-pill ${pix.gateway?.configured ? "gateway-ok" : "gateway-pending"}`}><ShieldCheck size={15} /> {pix.gateway?.configured ? "InfinitePay conectada" : "InfinitePay pendente"}</span></div>
      <div className="finance-config-grid">
        <div className="finance-config-card">
          <div className="config-card-head"><span className="config-icon"><WalletCards size={18} /></span><div><b>InfinitePay · Checkout Integrado</b><small>API oficial · sem ambiente de testes</small></div></div>
          <p>{pix.gateway?.configured ? "As credenciais ficam no backend. O link é criado no servidor com o valor recalculado a partir da reserva, e o cliente paga no checkout hospedado da InfinitePay." : "Cadastre INFINITEPAY_HANDLE (InfiniteTag sem o $) ou INFINITEPAY_API_KEY nos secrets do Cloudflare Pages para habilitar as cobranças."}</p>
          <div className="config-status"><span className={pix.gateway?.handleConfigured ? "status confirmed" : "status pending"}>{pix.gateway?.handleConfigured ? "Handle configurada" : "Handle pendente"}</span><span className={pix.gateway?.apiKeyConfigured ? "status confirmed" : "status pending"}>{pix.gateway?.apiKeyConfigured ? "API Key configurada" : "API Key opcional"}</span><span className="status pending">{pix.gateway?.optionsEnabled ? "Pagamento único ativo" : "Sem pagamento único"}</span></div>
          <button className="admin-primary" type="button" onClick={testGateway} disabled={gatewayTest?.status === "testing"}>{gatewayTest?.status === "testing" ? "Verificando..." : "Verificar configuração"}</button>
          {gatewayTest && gatewayTest.status !== "testing" && <div className="gateway-report"><p className={gatewayTest.ok ? "config-result success" : "config-result"}>{gatewayTest.ok ? "Configuração completa: os links podem ser criados." : "Ainda falta configuração para criar links."}</p>{gatewayTest.diagnosis && <div className="gateway-diagnosis"><b>{gatewayTest.diagnosis.title}</b><p>{gatewayTest.diagnosis.message}</p>{gatewayTest.diagnosis.action && <p><b>Como resolver:</b> {gatewayTest.diagnosis.action}</p>}</div>}{gatewayTest.note && <p>{gatewayTest.note}</p>}<div className="gateway-meta"><span>Provedor: InfinitePay</span><span>API: {gatewayTest.baseUrl}</span><span>Webhook: {gatewayTest.siteUrl}/api/payments/webhook</span></div></div>}
        </div>
        <div className="finance-config-card"><div className="config-card-head"><span className="config-icon"><ShieldCheck size={18} /></span><div><b>Checklist da integração</b><small>Verificado pelo backend</small></div></div><div className="setup-checklist">{(gatewayTest?.checks || []).map(check => <span key={check.id} className={check.ok ? "done" : "pending-check"} title={check.detail}>● {check.label} — {check.detail}</span>)}{!gatewayTest?.checks?.length && <><span className="pending-check">● Handle ou API Key no backend</span><span className="pending-check">● Link com pagamento único e expiração</span><span className="pending-check">● Webhook público configurado</span><span className="pending-check">● Confirmação por /payment_check</span></>}</div></div>
      </div>
      <div className="finance-section-title"><h3>Como o dinheiro entra</h3><p>O valor cobrado é sempre o total do atendimento, recalculado no servidor.</p></div>
      <div className="payment-method-grid"><div className="payment-method-card"><b>Pix</b><span>Link da InfinitePay com QR Code no valor integral. A confirmação vem do webhook validado em /payment_check.</span><strong className={pix.gateway?.configured ? "method-ready" : "method-pending"}>{pix.gateway?.configured ? "Pronto" : "Aguardando credenciais"}</strong></div><div className="payment-method-card"><b>Cartão de crédito</b><span>Checkout hospedado da InfinitePay, em até 12x. O site não vê nem armazena dados do cartão.</span><strong className={pix.gateway?.configured ? "method-ready" : "method-pending"}>{pix.gateway?.configured ? "Pronto" : "Aguardando credenciais"}</strong></div><div className="payment-method-card"><b>InfiniteTap e presencial</b><span>Deep link do InfiniteTap ou registro manual. Sempre com confirmação administrativa registrada.</span><strong className="method-ready">Disponível</strong></div></div>
      <div className="finance-grid"><div className="finance-highlight"><span>Faturamento previsto</span><b>{money(activeBookings.reduce((sum, item) => sum + paidCents(item), 0))}</b><small>{activeBookings.length} reserva(s) confirmada(s)</small></div><div className="finance-highlight light"><span>Transações confirmadas</span><b>{money(paymentStats?.approvedCents ?? transactions.filter(item => item.status === "approved").reduce((sum, item) => sum + item.amountCents, 0))}</b><small>{paymentStats?.approved ?? transactions.filter(item => item.status === "approved").length} pagamento(s) aprovados</small></div></div>
      <div className="status-grid">
        <div className="status-card"><span>Pagamentos pendentes</span><b>{paymentStats?.pending ?? 0}</b><small>aguardando confirmação</small></div>
        <div className="status-card ok"><span>Aprovados</span><b>{paymentStats?.approved ?? 0}</b><small>pagos e confirmados</small></div>
        <div className="status-card warn"><span>Com falha</span><b>{paymentStats?.failed ?? 0}</b><small>recusados ou com erro</small></div>
        <div className="status-card"><span>Em análise</span><b>{paymentStats?.review ?? 0}</b><small>valor divergente/conflito</small></div>
        <div className="status-card"><span>Reservas confirmadas</span><b>{overview?.counts.confirmed ?? activeBookings.length}</b><small>atendimentos ativos</small></div>
        <div className="status-card danger"><span>Reembolsos</span><b>{paymentStats?.refunds ?? overview?.counts.refunds ?? 0}</b><small>aguardando devolução</small></div>
      </div>
      {transactions.some(item => item.refundStatus === "refund_pending") && <div className="panel refund-panel"><div className="panel-head"><div><h3>Solicitações de reembolso</h3><p>Estorne no App/Conta Web da InfinitePay e depois clique em “Concluir reembolso”.</p></div></div>{transactions.filter(item => item.refundStatus === "refund_pending").map(item => <div className="payment-row" key={`refund-${item.id}`}><div><b>{item.bookingCode} · {item.customerName}</b><span>{money(item.amountCents)} · solicitado em {item.refundRequestedAt ? new Date(item.refundRequestedAt).toLocaleDateString("pt-BR") : "agora"}</span></div><span className="status pending">Reembolso solicitado</span><button className="admin-primary" onClick={() => refundAction(item.bookingCode, "refund_complete")}>Concluir reembolso</button></div>)}</div>}
      <div className="finance-config-grid">
        <div className="panel"><div className="panel-head"><div><h3>Registrar pagamento presencial</h3><p>Dinheiro, Pix na hora ou cartão na maquininha. Fica gravado como confirmação administrativa.</p></div></div><form className="form-grid" onSubmit={registerManualPayment}><label>Código da reserva<input value={manual.code} onChange={e => setManual({ ...manual, code: e.target.value })} placeholder="DS-AB12" required /></label><label>Forma de pagamento<select value={manual.method} onChange={e => setManual({ ...manual, method: e.target.value })}><option value="infinite_tap">InfiniteTap (presencial)</option><option value="cash">Dinheiro (presencial)</option><option value="pix_manual">Pix manual (conferido no extrato)</option><option value="transfer">Transferência bancária</option><option value="card_manual">Cartão na maquininha</option></select></label><label>Valor (R$)<input type="number" min="1" step="0.01" value={manual.amount} onChange={e => setManual({ ...manual, amount: e.target.value })} placeholder="deixe vazio para usar o total" /></label><label>NSU/identificador (opcional)<input value={manual.transactionId} onChange={e => setManual({ ...manual, transactionId: e.target.value })} placeholder="comprovante" /></label><label className="wide">Observação<input value={manual.note} onChange={e => setManual({ ...manual, note: e.target.value })} placeholder="Ex.: pago em dinheiro na primeira visita" /></label><button className="admin-primary" type="submit">Registrar pagamento</button></form></div>
        <div className="panel"><div className="panel-head"><div><h3>InfiniteTap (celular como maquininha)</h3><p>Gera o deep link oficial do app. A venda não é marcada como paga automaticamente.</p></div></div><form className="form-grid" onSubmit={generateTapLink}><label>Código da reserva<input value={tapForm.code} onChange={e => setTapForm({ ...tapForm, code: e.target.value })} placeholder="DS-AB12" required /></label><label>Modalidade<select value={tapForm.method} onChange={e => setTapForm({ ...tapForm, method: e.target.value })}><option value="credit">Crédito</option><option value="debit">Débito</option></select></label><label>Parcelas<select value={tapForm.installments} onChange={e => setTapForm({ ...tapForm, installments: Number(e.target.value) })}>{[1,2,3,4,5,6,7,8,9,10,11,12].map(n => <option key={n} value={n}>{n}x</option>)}</select></label><button className="outline-button" type="submit">Gerar link InfiniteTap</button></form>{tapResult && <div className="gateway-report"><p>{tapResult.message}</p><a className="outline-button" href={tapResult.deeplink}>Abrir no app InfinitePay</a><small>Depois da venda, confirme o NSU em “Registrar pagamento presencial”.</small></div>}</div>
      </div>
      <div className="panel payment-list"><h3>Histórico de transações</h3>{transactions.length === 0 && <p className="empty-state">Nenhuma cobrança registrada ainda.</p>}{transactions.map(item => <div className="payment-row" key={item.id}><div><b>{item.bookingCode} · {item.customerName}</b><span>{item.serviceLabel} · {formatDate(item.appointmentDate)} · {item.method}{item.installments > 1 ? ` · ${item.installments}x` : ""} · {item.provider}</span><span>{item.transactionNsu ? `NSU ${item.transactionNsu}` : item.orderNsu}{item.confirmationMode === "admin" ? " · confirmação administrativa" : ""}</span></div><strong>{money(item.amountCents)}</strong><span className={`status ${item.status === "approved" ? "confirmed" : "pending"}`}>{statusText(item.status)}</span><div className="booking-actions">{item.status === "approved" && item.refundStatus !== "refunded" && <button className="outline-button" onClick={() => refundAction(item.bookingCode, "refund_request")}>Solicitar reembolso</button>}{item.refundStatus === "refund_pending" && <button className="admin-primary" onClick={() => refundAction(item.bookingCode, "refund_complete")}>Concluir reembolso</button>}</div></div>)}</div>
      <div className="finance-help"><h3>Conta de recebimento</h3><p>O dinheiro cai na conta InfinitePay cadastrada pela titular. O site não armazena senha bancária, dados de cartão ou chave de API no navegador.</p><a href="https://www.infinitepay.io/checkout-documentacao" target="_blank" rel="noreferrer" className="outline-button">Abrir documentação da InfinitePay <ChevronRight size={14} /></a></div>
    </div>}
    {tab === "servicos" && <div className="admin-panel-page"><div className="page-toolbar"><div><h2>Serviços e valores</h2><p>Altere os preços e a duração. As mudanças passam a valer no site e nas novas cobranças.</p></div><span className="secure-pill"><ShieldCheck size={15} /> persistente</span></div><form className="services-admin-card" onSubmit={saveServices}>{services.map((service) => <div className="service-admin-row" key={service.id}><div><b>{service.title}</b><small>ID: {service.id}</small></div><label>Preço (R$)<input type="number" min="0" step="0.01" value={(service.priceCents / 100).toFixed(2)} onChange={e => setServices(current => current.map(item => item.id === service.id ? { ...item, priceCents: Math.round(Number(e.target.value || 0) * 100) } : item))} /></label><label>Duração<select value={service.duration} onChange={e => setServices(current => current.map(item => item.id === service.id ? { ...item, duration: Number(e.target.value) } : item))}><option value={30}>30 min</option><option value={60}>60 min</option><option value={90}>90 min</option><option value={120}>120 min</option></select></label></div>)}<button className="admin-primary" type="submit">Salvar valores dos serviços</button></form></div>}
    {tab === "email" && <div className="admin-panel-page"><div className="page-toolbar"><div><span className="admin-kicker">RESEND · E-MAIL TRANSACIONAL</span><h2>Configuração de e-mail</h2><p>A chave fica somente nos secrets do backend e nunca aparece no navegador.</p></div><span className={`secure-pill ${email?.config.configured ? "gateway-ok" : "gateway-pending"}`}><Mail size={15} /> {email?.config.configured ? "configurado" : "aguardando secrets"}</span></div><div className="finance-config-grid"><div className="finance-config-card"><div className="config-card-head"><span className="config-icon"><Mail size={18} /></span><div><b>Conexão com Resend</b><small>API oficial · ambiente {email?.config.environment || "production"}</small></div></div><div className="config-status"><span className={email?.config.configured ? "status confirmed" : "status pending"}>{email?.config.configured ? "Secrets encontrados" : "Secrets pendentes"}</span></div><p>Remetente: {email?.config.from || "não configurado"}<br />Destinatário atual: {email?.config.to || "não configurado"}<br />Chave: não exibida no navegador</p><form className="email-recipient-form" onSubmit={saveAdminEmail}><label>E-mail que receberá as notificações<input type="email" value={adminEmail} onChange={e => setAdminEmail(e.target.value)} placeholder="mariana@exemplo.com" required /></label><button className="outline-button" type="submit">Salvar e-mail administrativo</button></form><div className="booking-actions"><button className="admin-primary" type="button" onClick={() => emailAction("connection")}>Testar conexão</button><button className="outline-button" type="button" onClick={() => emailAction("test_email")}>Enviar e-mail de teste</button><button className="outline-button" type="button" onClick={() => toggleEmailGlobal(!email?.config.enabled)}>{email?.config.enabled ? "Desativar notificações" : "Ativar notificações"}</button></div></div><div className="finance-config-card"><div className="config-card-head"><span className="config-icon"><ShieldCheck size={18} /></span><div><b>Resumo do histórico</b><small>Status separado do pagamento</small></div></div><div className="email-stats"><div><b>{email?.stats.total || 0}</b><span>total</span></div><div><b>{email?.stats.pending || 0}</b><span>pendentes</span></div><div><b>{email?.stats.failed || 0}</b><span>falhas</span></div></div><p>{email?.stats.lastUpdated ? `Última atualização: ${new Date(email.stats.lastUpdated).toLocaleString("pt-BR")}` : "Nenhum e-mail processado ainda."}</p></div></div><div className="panel"><div className="panel-head"><div><h3>Eventos habilitados</h3><p>As preferências são salvas no D1 e respeitadas pelo backend.</p></div></div>{Object.entries({ new_booking: "Novo agendamento", booking_confirmed: "Agendamento confirmado", booking_cancelled: "Agendamento cancelado", booking_changed: "Agendamento alterado", payment_confirmed: "Pagamento confirmado", payment_pending: "Pagamento pendente", payment_failed: "Falha no pagamento", payment_refunded: "Pagamento reembolsado", tutor_booking_received: "Tutor: pedido recebido", tutor_booking_confirmed: "Tutor: reserva confirmada", tutor_booking_cancelled: "Tutor: reserva cancelada", tutor_review_invite: "Tutor: convite de avaliação" }).map(([event, label]) => <label className="email-event" key={event}><span><b>{label}</b><small>Fila idempotente por agendamento e evento.</small></span><input type="checkbox" checked={email?.events[event] !== false} onChange={e => toggleEmailEvent(event, e.target.checked)} /></label>)}</div><div className="panel email-history"><div className="booking-filters"><select value={emailType} onChange={e => { setEmailType(e.target.value); window.setTimeout(refreshEmail, 0); }}><option value="">Todos os tipos</option><option value="new_booking">Novo agendamento</option><option value="booking_confirmed">Confirmado</option><option value="booking_cancelled">Cancelado</option><option value="payment_confirmed">Pagamento confirmado</option><option value="payment_pending">Pagamento pendente</option><option value="payment_failed">Falha no pagamento</option></select><select value={emailStatus} onChange={e => { setEmailStatus(e.target.value); window.setTimeout(refreshEmail, 0); }}><option value="">Todos os status</option><option value="pending">Pendente</option><option value="accepted">Aceito</option><option value="delivered">Entregue</option><option value="failed">Falhou</option></select><input type="date" value={emailFrom} onChange={e => { setEmailFrom(e.target.value); window.setTimeout(refreshEmail, 0); }} /><input type="date" value={emailTo} onChange={e => { setEmailTo(e.target.value); window.setTimeout(refreshEmail, 0); }} /><input placeholder="Código DS-..." value={emailCode} onChange={e => setEmailCode(e.target.value.toUpperCase())} onBlur={refreshEmail} /></div><div className="panel-head"><div><h3>Histórico de e-mails</h3><p>Aceito pelo Resend não significa entregue. A entrega depende dos eventos oficiais do provedor.</p></div></div>{email?.history?.length ? email.history.map(item => <div className="email-history-row" key={item.id}><div><b>{item.subject || item.event_type}</b><span>{item.booking_code} · {item.recipient || "destinatário pendente"} · {item.attempts} tentativa(s)</span>{item.last_error && <small>{item.last_error}</small>}</div><span className={`status ${item.status === "accepted" || item.status === "delivered" ? "confirmed" : item.status === "failed" ? "pending" : "pending"}`}>{item.status}</span>{item.status === "failed" && <button className="outline-button" type="button" onClick={() => retryEmail(item.id)}>Tentar novamente</button>}</div>) : <p className="empty-state">Nenhuma notificação de e-mail registrada.</p>}</div></div>}
    {tab === "pix" && <div className="admin-panel-page"><div className="page-toolbar"><div><h2>Configurações de pagamento</h2><p>Credenciais da InfinitePay ficam nos secrets do Cloudflare Pages, nunca no código ou no navegador.</p></div><span className={`secure-pill ${pix.gateway?.configured ? "gateway-ok" : "gateway-pending"}`}><ShieldCheck size={15} /> {pix.gateway?.configured ? "configurada" : "aguardando secrets"}</span></div><div className="secure-card"><div className="secure-card-icon"><LockKeyhole size={23} /></div><div><h3>Variáveis necessárias</h3><p>Cloudflare Pages → projeto do site → Settings → Variables and Secrets (Production).</p><div className="security-points"><span><ShieldCheck size={16} /> INFINITEPAY_HANDLE — InfiniteTag sem o $</span><span><ShieldCheck size={16} /> INFINITEPAY_API_KEY — opcional, habilita pagamento único e expiração do link</span><span><ShieldCheck size={16} /> PUBLIC_SITE_URL — URL pública usada no retorno e no webhook</span><span><ShieldCheck size={16} /> INFINITEPAY_DOC_NUMBER — CPF/CNPJ da conta, opcional no InfiniteTap</span></div></div></div><div className="finance-help"><h3>O que o sistema garante</h3><p>O valor é sempre recalculado no servidor a partir da reserva; links duplicados são evitados; o webhook não tem assinatura e por isso cada aviso é confirmado em /payment_check; estornos são feitos no App/Conta Web e registrados aqui como confirmação humana.</p><button className="admin-primary" type="button" onClick={() => setTab("financeiro")}>Abrir diagnóstico da InfinitePay <ChevronRight size={14} /></button></div></div>}

    </div></div>;
}
