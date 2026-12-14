import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { CalendarDays, Camera, Check, ChevronDown, ClipboardCheck, Clock3, Footprints, Heart, Instagram, MapPin, Menu, MessageCircle, PawPrint, ShieldCheck, Sparkles, Stethoscope, Utensils, House, X } from "lucide-react";
import { useSeo } from "@/hooks/useSeo";

const defaultServices = [
  { id: "viagem", title: "Visita domiciliar", category: "Atendimentos", tag: "Para viagens", price: 49, duration: 60, desc: "Alimentação, água, higiene, companhia e fotos do seu pet." },
  { id: "pos", title: "Pós-operatório", category: "Atendimentos", tag: "Cuidado especial", price: 54, duration: 60, desc: "Acompanhamento atento seguindo as orientações do veterinário." },
  { id: "fluido", title: "Fluido terapia", category: "Atendimentos", tag: "Atendimento pontual", price: 20, duration: 30, desc: "Administração de fluido com técnica e calma, conforme orientação veterinária." },
  { id: "banho", title: "Banho simples", category: "Atendimentos", tag: "Higiene", price: 20, duration: 60, desc: "Banho simples, com calma e atenção ao jeito de cada pet." },
  { id: "alimentacao", title: "Alimentação e hidratação", category: "Rotina e bem-estar", tag: "Rotina essencial", price: 25, duration: 60, desc: "Comida conforme a rotina, água fresca, potes higienizados e petiscos autorizados." },
  { id: "higiene", title: "Higiene e limpeza", category: "Rotina e bem-estar", tag: "Ambiente cuidado", price: 25, duration: 60, desc: "Limpeza do ambiente, tapetes, fezes, urina e caixas de areia." },
  { id: "passeios", title: "Passeios e atividades", category: "Atividades", tag: "Movimento", price: 35, duration: 60, desc: "Passeios combinados, exercícios e atividades adequadas ao seu pet." },
  { id: "especiais", title: "Cuidados especiais", category: "Cuidados especiais", tag: "Atenção individual", price: 45, duration: 60, desc: "Medicamentos orientados, idosos e observação de mudanças de saúde ou comportamento." },
];
const faqs = [
  ["Quais animais são atendidos?", "Cães, gatos e pássaros. Cada atendimento é adaptado à rotina, porte e personalidade do animal."],
  ["Como funciona a visita domiciliar?", "Você escolhe o serviço, a data e quantos horários quiser no mesmo dia. Durante cada visita, seu pet recebe os cuidados combinados e você recebe atualizações."],
  ["Posso agendar mais de um horário no mesmo dia?", "Sim. Na etapa de horário você pode marcar vários horários para a mesma data — por exemplo 09:00 e 17:00 — e o valor é calculado por visita."],
  ["Quando minha reserva é confirmada?", "A reserva só é gerada depois que o pagamento integral é conferido pela Mariana. Antes disso o horário fica apenas segurado por 30 minutos."],
  ["Como funciona o pagamento?", "Depois de escolher os serviços e os horários, você é levado ao checkout seguro da InfinitePay e paga com Pix ou cartão de crédito em até 12x. A reserva é confirmada automaticamente depois que o backend valida o pagamento na InfinitePay."],
  ["Posso cancelar um agendamento?", "Sim. Em Minhas reservas, informe o código da reserva e o WhatsApp usado no cadastro. Reservas feitas neste mesmo navegador aparecem automaticamente para consulta e cancelamento."],
];
const iconFor = (id: string) => ({ banho: "🫧", fluido: "💧", pos: "🩺", alimentacao: "🥣", higiene: "🧼", passeios: "🐾", especiais: "🩺" }[id] || "🏡");
const serviceDetails = [
  { icon: Utensils, title: "Alimentação e hidratação", text: "Alimentação conforme a rotina, água fresca, higienização dos potes e petiscos autorizados." },
  { icon: Sparkles, title: "Higiene e limpeza", text: "Limpeza do ambiente, recolhimento de fezes e urina, troca de tapetes e limpeza de caixas de areia." },
  { icon: Footprints, title: "Passeios e atividades", text: "Passeios combinados, exercícios e atividades recreativas adequadas ao animal." },
  { icon: Stethoscope, title: "Cuidados especiais", text: "Medicamentos conforme orientação e capacitação, atenção a animais idosos e observação de alterações." },
  { icon: House, title: "Visita domiciliar", text: "Alimentação, água, higiene, companhia e fotos do seu pet enquanto você viaja ou trabalha." },
  { icon: Heart, title: "Fluido terapia e banho simples", text: "Fluido terapia conforme orientação veterinária e banho simples, com calma e atenção ao jeito de cada pet." },
];
const petTypes = ["Cães", "Gatos", "Calopsitas", "Papagaios", "Agapornis", "Periquitos", "Coelhos", "Hamsters", "Porquinhos-da-índia", "Jabutis"];
const processSteps = ["Primeiro contato e identificação das necessidades.", "Definição da quantidade e duração das visitas.", "Conhecimento da rotina e particularidades do pet.", "Realização dos atendimentos conforme combinado.", "Envio de fotos, vídeos e atualizações ao tutor."];
const differentiators = ["Atendimento individualizado.", "Respeito à rotina do animal.", "Carinho, responsabilidade e dedicação.", "Atualizações durante as visitas.", "Formação em Auxiliar Veterinária."];
const timeOptions = ["08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30", "18:00", "19:00"];
const maxTimes = 6;
const STORAGE_KEY = "diniz_saved_bookings";

const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const tomorrow = () => { const date = new Date(Date.now() + 86400000); return date.toISOString().slice(0, 10); };
const formatDate = (value: string) => String(value || "").split("-").reverse().join("/");

type Hold = { token: string; expiresAt: string; holdMinutes: number; serviceLabel: string; date: string; times: string[]; totalCents: number; gatewayConfigured: boolean; provider?: string };
type Address = { cep: string; state: string; city: string; neighborhood: string; street: string; number: string; complement: string; reference: string };
type Booking = { code: string; customerName: string; phone?: string; petName: string; address?: Address | null; serviceLabel: string; appointmentDate: string; appointmentTime: string; appointmentTimes?: string[]; totalCents: number; paymentCents?: number; status: string; paymentStatus: string; token?: string };
type PaymentTransaction = { id: string; provider?: string; method: string; installments: number; amountCents: number; status: string; checkoutUrl?: string | null; transactionNsu?: string | null; captureMethod?: string | null; orderNsu?: string };
type SavedBooking = { token: string; code: string; petName: string };
const paymentStatusText = (status: string) => ({ pending: "Aguardando pagamento", approved: "Pagamento aprovado", refused: "Pagamento recusado", expired: "Pagamento expirado", cancelled: "Pagamento cancelado", refund_pending: "Reembolso solicitado", refunded: "Reembolso concluído", review: "Em análise" }[status] || status);
type Diagnosis = { title?: string; message?: string; action?: string; code?: string; status?: number };

async function readApiResponse(response: Response): Promise<Record<string, any>> {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return {
      error: response.status >= 500
        ? "O servidor encontrou um erro inesperado. Tente novamente em instantes."
        : "A resposta do servidor não pôde ser interpretada. Tente novamente.",
      code: "invalid_json_response",
    };
  }
}

function loadSaved(): SavedBooking[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => item?.token && item?.code).slice(0, 8) : [];
  } catch {
    return [];
  }
}

export default function Home() {
  const [location] = useLocation();
  useSeo({
    title: "Diniz Sitter — Pet sitter em Osasco | Visita domiciliar e cuidado em casa",
    description: "Pet sitter em Osasco e região: visita domiciliar, alimentação, banho, passeios e cuidados especiais para cães, gatos e aves. Agende online com Pix ou cartão.",
    path: location === "/meus-agendamentos" ? "/meus-agendamentos" : "/",
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>(["viagem"]);
  const [date, setDate] = useState(tomorrow);
  const [bookedTimes, setBookedTimes] = useState<string[]>([]);
  const [times, setTimes] = useState<string[]>(["10:00"]);
  const [step, setStep] = useState(1);
  const [openFaq, setOpenFaq] = useState(0);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ customerName: "", phone: "", petName: "", petType: "Cães", otherPetType: "", address: { cep: "", state: "", city: "", neighborhood: "", street: "", number: "", complement: "", reference: "" } as Address });
  const [hold, setHold] = useState<Hold | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [lookup, setLookup] = useState({ code: "", phone: "" });
  const [foundBooking, setFoundBooking] = useState<Booking | null>(null);
  const [saved, setSaved] = useState<SavedBooking[]>([]);
  const [savedDetails, setSavedDetails] = useState<Booking[]>([]);
  const [cancelNotice, setCancelNotice] = useState("");
  const [services, setServices] = useState(defaultServices);
  const [paymentTransaction, setPaymentTransaction] = useState<PaymentTransaction | null>(null);
  const [paymentNotice, setPaymentNotice] = useState("");
  const [paymentDiagnosis, setPaymentDiagnosis] = useState<Diagnosis | null>(null);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [remaining, setRemaining] = useState("");
  const [paid, setPaid] = useState(false);

  useEffect(() => { setSaved(loadSaved()); }, []);
  useEffect(() => { fetch("/api/settings").then(response => response.ok ? response.json() : null).then(data => { if (data?.services) setServices(defaultServices.map(service => { const updated = data.services.find((item: { id: string }) => item.id === service.id); return updated ? { ...service, price: updated.priceCents / 100, duration: updated.duration } : service; })); }).catch(() => undefined); }, []);
  useEffect(() => { const requested = new URLSearchParams(window.location.search).get("service"); if (requested && defaultServices.some(service => service.id === requested)) { setSelected([requested]); window.setTimeout(() => document.getElementById("agendamento")?.scrollIntoView({ behavior: "smooth" }), 120); } }, []);
  useEffect(() => {
    const digits = form.address.cep.replace(/\D/g, "");
    if (digits.length !== 8) return;
    const controller = new AbortController();
    fetch(`https://viacep.com.br/ws/${digits}/json/`, { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => { if (data && !data.erro) setForm(current => ({ ...current, address: { ...current.address, state: data.uf || current.address.state, city: data.localidade || current.address.city, neighborhood: data.bairro || current.address.neighborhood, street: data.logradouro || current.address.street } })); })
      .catch(() => undefined);
    return () => controller.abort();
  }, [form.address.cep]);

  useEffect(() => { setBookedTimes([]); fetch(`/api/bookings?date=${encodeURIComponent(date)}`).then(response => response.ok ? response.json() : null).then(data => setBookedTimes(data?.bookedTimes || [])).catch(() => setBookedTimes([])); }, [date]);

  // Reservas feitas neste navegador: consultadas pelo token individual, sem pedir telefone.
  useEffect(() => {
    if (location !== "/meus-agendamentos" || !saved.length) return;
    let active = true;
    Promise.all(saved.map(async (item) => {
      try {
        const response = await fetch(`/api/bookings?token=${encodeURIComponent(item.token)}`);
        if (!response.ok) return null;
        const data = await response.json();
        return data.booking ? { ...data.booking, token: item.token } : null;
      } catch { return null; }
    })).then((list) => { if (active) setSavedDetails(list.filter(Boolean) as Booking[]); });
    return () => { active = false; };
  }, [location, saved]);

  const perVisit = useMemo(() => selected.reduce((sum, id) => sum + (services.find(s => s.id === id)?.price ?? 0), 0), [selected, services]);
  const duration = useMemo(() => selected.reduce((sum, id) => sum + (services.find(s => s.id === id)?.duration ?? 0), 0), [selected, services]);
  const total = perVisit * Math.max(1, times.length);

  const toggleService = (id: string) => setSelected(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  const toggleTime = (value: string) => setTimes(current => current.includes(value) ? current.filter(item => item !== value) : [...current, value].sort().slice(0, maxTimes));

  useEffect(() => {
    if (!hold?.expiresAt || step !== 4) return;
    const update = () => {
      const diff = Date.parse(hold.expiresAt) - Date.now();
      if (diff <= 0) { setRemaining("expirado"); return; }
      const minutes = Math.floor(diff / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);
      setRemaining(`${minutes}min ${String(seconds).padStart(2, "0")}s`);
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [hold, step]);

  useEffect(() => {
    if (!hold?.token || step !== 4 || paid) return;
    let active = true;
    const poll = async () => {
      try {
        const response = await fetch(`/api/payments?token=${encodeURIComponent(hold.token)}`);
        if (!response.ok) return;
        const data = await response.json();
        if (!active) return;
        const latest = data.transactions?.[0];
        if (latest) setPaymentTransaction(latest);
        if (data.confirmed && data.booking) markPaid(data);
      } catch { /* tenta no próximo ciclo */ }
    };
    const timer = window.setInterval(poll, 6000);
    return () => { active = false; window.clearInterval(timer); };
  }, [hold, step, paid]);

  function rememberBooking(token: string | undefined, code: string) {
    if (!token || !code) return;
    const next = [{ token, code, petName: form.petName || booking?.petName || "Pet" }, ...saved.filter(item => item.code !== code)].slice(0, 8);
    setSaved(next);
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* navegador sem storage */ }
  }

  function markPaid(data: Record<string, any>) {
    const confirmed = data.booking as Booking;
    if (!confirmed) return;
    setBooking(confirmed);
    setPaid(true);
    setStep(5);
    rememberBooking(hold?.token, confirmed.code);
  }

  async function submitBooking() {
    setNotice("");
    if (!times.length) return setNotice("Escolha pelo menos um horário.");
    const petType = form.petType === "Outros" ? form.otherPetType.trim() : form.petType;
    const address = form.address;
    if (!petType) return setNotice("Informe qual é o tipo do animal.");
    if (!/^\d{5}-?\d{3}$/.test(address.cep)) return setNotice("Informe um CEP válido no formato 00000-000.");
    if (!address.state.trim()) return setNotice("Informe o estado do local do atendimento.");
    if (!address.city.trim()) return setNotice("Informe a cidade do local do atendimento.");
    if (!address.neighborhood.trim()) return setNotice("Informe o bairro do local do atendimento.");
    if (!address.street.trim()) return setNotice("Informe o nome da rua ou avenida.");
    if (!address.number.trim()) return setNotice("Informe o número da residência.");
    setSubmitting(true);
    try {
      const response = await fetch("/api/bookings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...form, petType, address: { ...address, cep: address.cep.replace(/\D/g, "").replace(/(\d{5})(\d{3})/, "$1-$2") }, services: selected, times, date }) });
      const data = await readApiResponse(response);
      if (!response.ok) {
        if (data.code === "slot_conflict") {
          setStep(2);
          setNotice(data.error || "Esse horário acabou de ser reservado. Escolha outro.");
          fetch(`/api/bookings?date=${encodeURIComponent(date)}`).then(item => item.ok ? item.json() : null).then(item => setBookedTimes(item?.bookedTimes || [])).catch(() => undefined);
          return;
        }
        throw new Error(data.error || "Não foi possível iniciar o agendamento.");
      }
      setHold(data.hold);
      setStep(4);
      setPaymentNotice("Escolha Pix ou cartão. Você será levado ao checkout seguro da InfinitePay e o horário fica segurado por 30 minutos.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Não foi possível iniciar o agendamento."); } finally { setSubmitting(false); }
  }

  async function startPayment(method: "PIX" | "CREDIT_CARD") {
    const activeToken = hold?.token;
    if (!activeToken) return;
    setPaymentLoading(true); setPaymentNotice(""); setPaymentDiagnosis(null);
    try {
      const response = await fetch("/api/payments", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: activeToken, method }) });
      const data = await readApiResponse(response);
      if (!response.ok) {
        setPaymentDiagnosis(data.diagnosis || null);
        throw new Error(data.error || "Não foi possível iniciar o pagamento.");
      }
      if (data.paid && data.booking) { markPaid(data); return; }
      if (data.checkoutUrl) {
        setPaymentTransaction(data.transaction || null);
        try { window.sessionStorage.setItem("diniz_checkout_token", activeToken); } catch { /* ignora navegador sem storage */ }
        setPaymentNotice("Abrindo o checkout seguro da InfinitePay...");
        window.location.assign(data.checkoutUrl);
        return;
      }
      setPaymentTransaction(data.transaction || null);
      setPaymentNotice("Cobrança criada. A reserva será confirmada assim que o pagamento for validado pela InfinitePay.");
    } catch (error) { setPaymentNotice(error instanceof Error ? error.message : "Não foi possível iniciar o pagamento."); } finally { setPaymentLoading(false); }
  }

  async function refreshPayment() {
    if (!hold?.token) return;
    setPaymentLoading(true);
    try {
      const response = await fetch(`/api/payments?token=${encodeURIComponent(hold.token)}&refresh=1`);
      const data = await readApiResponse(response);
      const latest = data.transactions?.[0];
      if (latest) setPaymentTransaction(latest);
      if (data.confirmed && data.booking) markPaid(data);
      else setPaymentNotice("O pagamento ainda não foi identificado. A confirmação automática pode levar alguns segundos após a aprovação no checkout.");
    } catch { setPaymentNotice("Não foi possível consultar o pagamento agora."); } finally { setPaymentLoading(false); }
  }

  function resetBooking() {
    setHold(null); setBooking(null); setPaid(false); setStep(1); setPaymentTransaction(null); setPaymentNotice(""); setPaymentDiagnosis(null); setNotice("");
  }

  async function findBooking(event: React.FormEvent) {
    event.preventDefault(); setCancelNotice(""); setFoundBooking(null);
    const response = await fetch(`/api/bookings?code=${encodeURIComponent(lookup.code.trim().toUpperCase())}&phone=${encodeURIComponent(lookup.phone)}`);
    const data = await readApiResponse(response);
    if (!response.ok) return setCancelNotice(data.error || "Nenhum agendamento encontrado.");
    setFoundBooking(data.booking);
  }

  async function cancelBooking(item: Booking) {
    const payload = item.token ? { token: item.token } : { code: item.code, phone: lookup.phone };
    const response = await fetch("/api/bookings", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    const data = await readApiResponse(response);
    setCancelNotice(data.error || data.message || "Agendamento atualizado.");
    if (response.ok) {
      setFoundBooking(current => current && current.code === item.code ? data.booking : current);
      setSavedDetails(current => current.map(entry => entry.code === item.code ? data.booking : entry));
    }
  }

  const statusLabel = (item: Booking) => item.status === "cancelled" ? "Cancelado" : item.status === "payment_review" ? "Em análise" : item.status === "expired" ? "Expirado" : item.paymentStatus === "paid" ? "Confirmado" : "Aguardando pagamento";
  const bookingCard = (item: Booking, withCancel = true) => (
    <div className="lookup-result" key={item.code}>
      <b>{item.code} · {item.petName}</b>
      <span>{item.serviceLabel} · {formatDate(item.appointmentDate)} às {(item.appointmentTimes?.length ? item.appointmentTimes : [item.appointmentTime]).join(", ")}</span>
      <span className={`status ${item.status === "cancelled" ? "pending" : "confirmed"}`}>{statusLabel(item)}</span>
      {withCancel && item.status === "confirmed" && <button type="button" className="outline-button" onClick={() => cancelBooking(item)}>Cancelar esta reserva</button>}
      {item.status === "payment_review" && <small>Pagamento recebido; a Mariana vai entrar em contato para ajustar o horário.</small>}
    </div>
  );

  return <div className="site-shell">
    <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
    <header className="topbar">
      <a className="brand" href="#inicio" aria-label="Diniz Sitter início"><img className="brand-logo" src="/logo.svg" alt="Diniz Sitter" width={188} height={48} /></a>
      <nav className={mobileOpen ? "nav-links open" : "nav-links"} aria-label="Menu principal">
        <a href="#inicio" onClick={() => setMobileOpen(false)}>Início</a>
        <a href="/servicos" onClick={() => setMobileOpen(false)}>Serviços</a>
        <a href="#pets" onClick={() => setMobileOpen(false)}>Pets</a>
        <a href="#como-funciona" onClick={() => setMobileOpen(false)}>Como funciona</a>
        <a href="#diferenciais" onClick={() => setMobileOpen(false)}>Diferenciais</a>
        <a href="#agendamento" onClick={() => setMobileOpen(false)}>Agendamento</a>
        <a href="#sobre" onClick={() => setMobileOpen(false)}>Sobre mim</a>
        <a href="#duvidas" onClick={() => setMobileOpen(false)}>Dúvidas</a>
        <a href="#contato" onClick={() => setMobileOpen(false)}>Contato</a>
        <a href="/meus-agendamentos" onClick={() => setMobileOpen(false)}>Minhas reservas</a>
      </nav>
      <div className="top-actions">
        <a className="button button-small" href="#agendamento">Agendar <span aria-hidden="true">↗</span></a>
        <button className="menu-button" type="button" aria-expanded={mobileOpen} aria-label={mobileOpen ? "Fechar menu" : "Abrir menu"} onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X size={20} /> : <Menu size={20} />}</button>
      </div>
    </header>
    <main id="conteudo">
      <section id="inicio" className="hero section-pad">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-dot" /> Cuidado que deixa o coração tranquilo</p>
          <h1>Seu pet merece cuidado, <em>mesmo quando você estiver longe.</em></h1>
          <p className="hero-sub">Cuidados com carinho, atenção e responsabilidade para o seu melhor amigo continuar bem em casa.</p>
          <div className="hero-actions">
            <a className="button" href="#agendamento">Quero agendar <span aria-hidden="true">↗</span></a>
            <a className="text-link" href="/servicos">Conheça os serviços <span aria-hidden="true">→</span></a>
          </div>
          <div className="hero-trust">
            <div className="avatar-stack" aria-hidden="true"><span>🐶</span><span>🐱</span><span>🐦</span></div>
            <div><p><b>Atendimento próximo</b> em Osasco e região</p><small>Visitas com atualizações para o tutor</small></div>
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-image-wrap">
            <img src="/assets/pets-home.webp" alt="Cão e gato descansando em casa" width={612} height={408} fetchPriority="high" decoding="async" />
            <div className="image-note"><span className="note-icon"><Heart size={16} fill="currentColor" /></span><div><b>Bem cuidados</b><small>e muito amados</small></div></div>
          </div>
          <div className="scribble">cuidado<br /><span>de verdade</span> <Sparkles size={17} /></div>
        </div>
      </section>
      <section className="proof-strip" aria-label="Diferenciais do atendimento">
        <div><ShieldCheck size={22} aria-hidden="true" /><span><b>Formação em</b> Auxiliar Veterinária</span></div>
        <div><Heart size={22} aria-hidden="true" /><span><b>Atualizações</b> para você acompanhar</span></div>
        <div><MapPin size={22} aria-hidden="true" /><span><b>Atendimento</b> em Osasco e região</span></div>
      </section>
      <section id="servicos" className="section-pad services-section">
        <div className="section-heading"><div><p className="eyebrow">Nossos serviços</p><h2>Cuidado completo<br /><em>para cada rotina.</em></h2></div><p>Visitas pensadas para cuidar do seu pet com atenção, presença e responsabilidade.</p></div>
        <div className="detail-service-grid">{serviceDetails.map(({ icon: Icon, title, text }) => <article className="detail-service-card" key={title}><span className="detail-service-icon"><Icon size={21} aria-hidden="true" /></span><h3>{title}</h3><p>{text}</p></article>)}</div>
        <div className="service-booking-note"><div><b>Também oferecemos atendimentos personalizados.</b><span>Conte a rotina do seu pet e combinamos o melhor formato.</span></div><a className="button button-small" href="/servicos">Ver serviços e agendar <span aria-hidden="true">↗</span></a></div>
      </section>
      <section id="pets" className="pets-section section-pad">
        <div className="pets-visual"><img src="/assets/pets-atendidos.webp" alt="Cães, gatos, aves e pequenos animais atendidos pela Diniz Sitter" width={1600} height={900} loading="lazy" decoding="async" /></div>
        <div className="pets-copy"><p className="eyebrow">Atendemos diferentes tipos de pets</p><h2>Cada espécie tem<br /><em>seu próprio jeito.</em></h2><p>O atendimento respeita a rotina, o espaço e as necessidades de cada animal, com cuidado próximo e comunicação com o tutor.</p><div className="pet-type-list">{petTypes.map(type => <span key={type}><PawPrint size={13} aria-hidden="true" /> {type}</span>)}</div></div>
      </section>
      <section id="como-funciona" className="process-section section-pad">
        <div className="section-heading"><div><p className="eyebrow">Como funciona o atendimento?</p><h2>Do primeiro contato<br /><em>às atualizações.</em></h2></div><p>Um processo simples para deixar tudo combinado antes da primeira visita.</p></div>
        <div className="process-grid">{processSteps.map((text, index) => <article className="process-card" key={text}><span className="process-number">0{index + 1}</span><span className="process-icon">{index === 0 ? <MessageCircle size={19} /> : index === 1 ? <CalendarDays size={19} /> : index === 2 ? <ClipboardCheck size={19} /> : index === 3 ? <Heart size={19} /> : <Camera size={19} />}</span><p>{text}</p></article>)}</div>
      </section>
      <section id="diferenciais" className="difference-section section-pad">
        <div className="difference-copy"><p className="eyebrow">Nossos diferenciais</p><h2>Presença que traz<br /><em>tranquilidade.</em></h2><p>O pet sitter acompanha o animal no ambiente em que ele já se sente seguro, mantendo hábitos e cuidados combinados com a família.</p><div className="difference-list">{differentiators.map(text => <span key={text}><ShieldCheck size={16} aria-hidden="true" /> {text}</span>)}</div></div>
        <div className="difference-note"><span className="secure-card-icon"><Stethoscope size={22} /></span><h3>Responsabilidade em cada visita</h3><p>O serviço de Pet Sitter não substitui consultas, diagnósticos ou procedimentos veterinários. Em caso de necessidade, o tutor é avisado para buscar atendimento profissional.</p></div>
      </section>
      <section id="sobre" className="about-section section-pad">
        <div className="about-photo about-gallery"><div className="about-gallery-track">{[1, 2, 3, 4, 1, 2, 3, 4].map((photo, index) => <img key={`${photo}-${index}`} src={`/assets/mariana-pet-0${photo}.webp`} alt={`Mariana cuidando de um paciente ${photo}`} width={700} height={933} loading="lazy" decoding="async" />)}</div><div className="mini-badge"><PawPrint size={16} aria-hidden="true" /> Mariana + seus pacientes</div><span className="gallery-hint">passe o mouse para pausar</span></div>
        <div className="about-copy"><p className="eyebrow">Quem cuida do seu pet</p><h2>Mais que cuidado.<br /><em>Presença.</em></h2><p>Eu sou a Mariana, apaixonada por animais e fundadora da Diniz Sitter. Criei este espaço para que você possa viajar, trabalhar ou simplesmente respirar tranquilo sabendo que seu melhor amigo está em boas mãos.</p><p>Meu trabalho respeita a rotina de cada animal e transforma cada visita em um momento seguro, leve e cheio de carinho.</p><a className="text-link" href="#contato">Vamos conversar <span aria-hidden="true">→</span></a><div className="signature">Mariana <small>Diniz Sitter</small></div></div>
      </section>
      <section id="agendamento" className="booking-section section-pad">
        <div className="booking-intro"><p className="eyebrow">Agendamento fácil e seguro</p><h2>Reserve um momento<br /><em>de cuidado.</em></h2><p>Escolha o serviço, um ou mais horários no mesmo dia e pague o valor integral no checkout seguro da InfinitePay (Pix ou cartão). A reserva é confirmada somente depois que o backend valida o pagamento.</p><div className="booking-steps" aria-hidden="true"><span className={step >= 1 ? "active" : ""}>01 <small>Serviço</small></span><i /><span className={step >= 2 ? "active" : ""}>02 <small>Horários</small></span><i /><span className={step >= 3 ? "active" : ""}>03 <small>Seus dados</small></span><i /><span className={step >= 4 ? "active" : ""}>04 <small>Pagamento</small></span></div></div>
        <div className="booking-card">
          <div className="booking-card-head"><span>Seu agendamento</span><span className="secure-label"><ShieldCheck size={15} aria-hidden="true" /> seguro</span></div>
          {step === 1 && <div className="booking-body"><label className="field-label">1. Escolha seus serviços</label>{services.map(service => <button type="button" aria-pressed={selected.includes(service.id)} className={selected.includes(service.id) ? "pick-row selected" : "pick-row"} key={service.id} onClick={() => toggleService(service.id)}><span className="pick-check">{selected.includes(service.id) && <Check size={15} />}</span><span className="pick-emoji" aria-hidden="true">{iconFor(service.id)}</span><span className="pick-text"><b>{service.title}</b><small>{service.category} · {service.duration} min</small></span><strong>{money(service.price)}</strong></button>)}<div className="summary-box"><div><span>Valor por visita</span><b>{money(perVisit)}</b></div><small>{duration} min por visita · você escolhe os horários na próxima etapa</small></div><button type="button" className="button full" disabled={!selected.length} onClick={() => setStep(2)}>Escolher data e horários <span aria-hidden="true">→</span></button></div>}
          {step === 2 && <div className="booking-body"><button type="button" className="back-step" onClick={() => setStep(1)}>← Voltar para serviços</button><label className="field-label" htmlFor="booking-date">2. Escolha a data e um ou mais horários</label><div className="date-time-grid"><label>Data<input id="booking-date" type="date" min={tomorrow()} value={date} onChange={e => setDate(e.target.value)} /></label><label>Horários selecionados<input readOnly value={times.length ? times.join(", ") : "nenhum"} /></label></div><div className="availability"><span><i className="available" /> Disponível</span><span><i className="busy" /> Reservado</span><span><i className="closed" /> Indisponível</span></div><div className="time-grid">{timeOptions.map(t => <button key={t} type="button" aria-pressed={times.includes(t)} aria-label={`Horário ${t}${bookedTimes.includes(t) ? " reservado" : ""}`} className={bookedTimes.includes(t) ? "busy-time" : times.includes(t) ? "chosen-time" : ""} disabled={bookedTimes.includes(t)} onClick={() => toggleTime(t)}>{t}</button>)}</div><div className="summary-box"><div><span>{times.length} visita(s) · {money(perVisit)} cada</span><b>{money(total)}</b></div><small>{formatDate(date)} · {times.length ? times.join(", ") : "escolha os horários"} · até {maxTimes} horários por dia</small></div><button type="button" className="button full" disabled={!times.length} onClick={() => setStep(3)}>Continuar <span aria-hidden="true">→</span></button></div>}
          {step === 3 && <div className="booking-body"><button type="button" className="back-step" onClick={() => setStep(2)}>← Voltar para horários</button><label className="field-label">3. Seus dados</label><div className="form-grid"><label>Seu nome<input value={form.customerName} onChange={e => setForm({ ...form, customerName: e.target.value })} placeholder="Como podemos te chamar?" autoComplete="name" required /></label><label>WhatsApp<input type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="(11) 99999-9999" autoComplete="tel" required /></label><label>Nome do pet<input value={form.petName} onChange={e => setForm({ ...form, petName: e.target.value })} placeholder="Ex.: Mel" required /></label><label>Animal<select value={form.petType} onChange={e => setForm({ ...form, petType: e.target.value, otherPetType: e.target.value === "Outros" ? form.otherPetType : "" })}><option>Cães</option><option>Gatos</option><option>Calopsitas</option><option>Papagaios</option><option>Agapornis</option><option>Periquitos</option><option>Coelhos</option><option>Hamsters</option><option>Porquinhos-da-índia</option><option>Jabutis</option><option>Outros</option></select></label>{form.petType === "Outros" && <label className="wide">Qual animal?<input value={form.otherPetType} onChange={e => setForm({ ...form, otherPetType: e.target.value.slice(0, 30) })} placeholder="Ex.: outro animal" maxLength={30} required /></label>}</div><div className="address-block"><div className="address-heading"><MapPin size={16} aria-hidden="true" /><div><b>Endereço do atendimento</b><small>Obrigatório para localizar o local da visita.</small></div></div><div className="form-grid"><label>CEP<input inputMode="numeric" autoComplete="postal-code" value={form.address.cep} onChange={e => setForm({ ...form, address: { ...form.address, cep: e.target.value.replace(/\D/g, "").slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2") } })} placeholder="06000-000" maxLength={9} required /></label><label>Estado<input value={form.address.state} onChange={e => setForm({ ...form, address: { ...form.address, state: e.target.value } })} placeholder="São Paulo" autoComplete="address-level1" required /></label><label>Cidade<input value={form.address.city} onChange={e => setForm({ ...form, address: { ...form.address, city: e.target.value } })} placeholder="Osasco" autoComplete="address-level2" required /></label><label>Bairro<input value={form.address.neighborhood} onChange={e => setForm({ ...form, address: { ...form.address, neighborhood: e.target.value } })} placeholder="Centro" required /></label><label className="wide">Rua ou avenida<input value={form.address.street} onChange={e => setForm({ ...form, address: { ...form.address, street: e.target.value } })} placeholder="Rua Exemplo" autoComplete="address-line1" required /></label><label>Número<input inputMode="numeric" value={form.address.number} onChange={e => setForm({ ...form, address: { ...form.address, number: e.target.value } })} placeholder="123" required /></label><label>Complemento <small>(opcional)</small><input value={form.address.complement} onChange={e => setForm({ ...form, address: { ...form.address, complement: e.target.value } })} placeholder="Casa 2" /></label><label className="wide">Ponto de referência <small>(opcional)</small><input value={form.address.reference} onChange={e => setForm({ ...form, address: { ...form.address, reference: e.target.value } })} placeholder="Próximo ao supermercado" /></label></div></div><div className="summary-box booking-review"><b>Confira antes de continuar</b><small>{form.customerName || "Cliente não informado"} · {form.phone || "WhatsApp não informado"}</small><small>{form.petName || "Pet não informado"} · {selected.map(id => services.find(service => service.id === id)?.title).filter(Boolean).join(" + ")}</small><small>{formatDate(date)} às {times.join(", ")} · {duration * times.length} min · pagamento integral</small><small>{form.address.street || "Rua não informada"}, {form.address.number || "s/n"} · {form.address.neighborhood || "Bairro não informado"} · {form.address.city || "Cidade não informada"}/{form.address.state || "UF"} · CEP {form.address.cep || "não informado"}</small><b>{money(total)}</b></div>{notice && <p className="inline-notice error" role="alert">{notice}</p>}<p className="consent-note">Ao continuar você concorda com os <a href="/termos-de-uso" target="_blank" rel="noreferrer">Termos de Uso</a> e a <a href="/politica-de-privacidade" target="_blank" rel="noreferrer">Política de Privacidade</a>.</p><button type="button" className="button full" disabled={submitting} onClick={submitBooking}>{submitting ? "Abrindo pagamento..." : "Revisar e ir para o pagamento"} <span aria-hidden="true">→</span></button></div>}
          {step === 4 && <div className="booking-body">
            <button type="button" className="back-step" onClick={resetBooking}>← Começar um novo agendamento</button>
            <label className="field-label">4. Pague o valor integral</label>
            <div className="summary-box booking-confirm"><div><span>Valor total</span><b>{money(hold?.totalCents ? hold.totalCents / 100 : total)}</b></div><small>{hold ? `${formatDate(hold.date)} às ${hold.times.join(", ")} · ${hold.serviceLabel}` : ""}</small>{remaining && <small aria-live="polite">{remaining === "expirado" ? "O prazo para pagamento expirou. Faça um novo agendamento." : `Horário segurado por ${remaining}`}</small>}</div>
            {paymentDiagnosis && <p className="inline-notice error" role="alert"><b>{paymentDiagnosis.title}.</b> {paymentDiagnosis.message} {paymentDiagnosis.action}</p>}
            {paymentNotice && <p className="inline-notice" role="status">{paymentNotice}</p>}
            {paymentTransaction?.status && <p className="inline-notice">Status da cobrança: <b>{paymentStatusText(paymentTransaction.status)}</b></p>}
            {hold?.gatewayConfigured ? <div className="payment-choice"><span className="field-label">Escolha como pagar</span><p className="payment-help">O pagamento é processado pela InfinitePay, no checkout seguro dela. O site não vê nem armazena dados do seu cartão.</p><div className="payment-options"><button type="button" disabled={paymentLoading} onClick={() => startPayment("PIX")}>Pagar com Pix</button><button type="button" disabled={paymentLoading} onClick={() => startPayment("CREDIT_CARD")}>Pagar com cartão</button></div><small className="payment-help">Cartão de crédito em até 12x, conforme as opções oferecidas pela InfinitePay no checkout. A reserva é confirmada automaticamente quando o backend valida o pagamento.</small></div> : <p className="inline-notice error">O pagamento online está temporariamente indisponível. Fale com a Mariana pelo WhatsApp para reservar.</p>}
            {paymentTransaction?.checkoutUrl && <a className="button full" href={paymentTransaction.checkoutUrl} target="_blank" rel="noreferrer">Reabrir o checkout da InfinitePay</a>}
            {paymentTransaction && paymentTransaction.status === "pending" && <button className="outline-button" type="button" disabled={paymentLoading} onClick={refreshPayment}><Clock3 size={14} /> Já paguei, verificar agora</button>}
            <a className="button full" href="https://wa.me/5511933753207" target="_blank" rel="noreferrer">Falar no WhatsApp <MessageCircle size={17} /></a>
          </div>}
          {step === 5 && <div className="booking-body success-state"><div className="success-icon"><Check size={27} /></div><h3>Reserva confirmada!</h3><p>Pagamento aprovado e horários reservados para você.</p>{booking && <div className="summary-box booking-confirm"><div><span>Código da reserva</span><b>{booking.code}</b></div><small>{formatDate(booking.appointmentDate)} às {(booking.appointmentTimes?.length ? booking.appointmentTimes : [booking.appointmentTime]).join(", ")} · {booking.serviceLabel}</small><small>Guarde este código. Neste navegador a reserva já aparece em “Minhas reservas”; em outro aparelho informe o código e o WhatsApp.</small></div>}{booking?.status === "payment_review" && <p className="inline-notice error" role="alert">O pagamento foi recebido, mas outro cliente ocupou o mesmo horário enquanto você finalizava. A Mariana vai entrar em contato para reorganizar ou estornar.</p>}<a className="button full" href="/meus-agendamentos">Ver minhas reservas <span aria-hidden="true">→</span></a><button className="outline-button" type="button" onClick={resetBooking}>Fazer outro agendamento</button></div>}
          <div className="booking-total"><span>Total estimado <small>· pagamento integral</small></span><b>{money(step >= 4 && hold ? hold.totalCents / 100 : total)}</b></div>
        </div>
      </section>
      {location === "/meus-agendamentos" && <section className="customer-area section-pad" id="meus-agendamentos">
        <div><p className="eyebrow">Área do cliente</p><h2>Minhas <em>reservas.</em></h2><p>As reservas feitas neste navegador aparecem automaticamente. Em outro aparelho, informe o código da reserva e o WhatsApp usado no cadastro.</p></div>
        <div className="customer-card">
          {savedDetails.length > 0 && <div className="lookup-results"><b>Neste navegador</b>{savedDetails.map(item => bookingCard(item))}</div>}
          <form onSubmit={findBooking} className="form-grid">
            <label>Código da reserva<input value={lookup.code} onChange={e => setLookup({ ...lookup, code: e.target.value.toUpperCase() })} placeholder="DS-AB12" maxLength={12} required /></label>
            <label>WhatsApp usado no cadastro<input type="tel" value={lookup.phone} onChange={e => setLookup({ ...lookup, phone: e.target.value })} placeholder="(11) 99999-9999" autoComplete="tel" required /></label>
            <button className="button full wide" type="submit">Consultar reserva <span aria-hidden="true">→</span></button>
          </form>
          {foundBooking && <div className="lookup-results"><b>Reserva encontrada</b>{bookingCard(foundBooking)}</div>}
          {cancelNotice && <p className="inline-notice" role="status">{cancelNotice}</p>}
          <p className="lookup-note">Por segurança, a consulta mostra apenas o essencial: pet, serviço, data, horário, valor e situação. O endereço completo fica visível só para a administração.</p>
        </div>
      </section>}
      <section id="duvidas" className="faq-section section-pad">
        <div><p className="eyebrow">Dúvidas frequentes</p><h2>Tudo bem<br /><em>explicadinho.</em></h2><p className="faq-note">Ainda ficou alguma dúvida? <a href="#contato">Manda uma mensagem</a>, vou adorar ajudar.</p></div>
        <div className="faq-list">{faqs.map(([q, a], i) => <div className={openFaq === i ? "faq-item open" : "faq-item"} key={q}><button type="button" aria-expanded={openFaq === i} onClick={() => setOpenFaq(openFaq === i ? -1 : i)}><span>{q}</span><ChevronDown size={18} aria-hidden="true" /></button>{openFaq === i && <p>{a}</p>}</div>)}</div>
      </section>
      <section id="contato" className="contact-section section-pad">
        <div className="contact-card"><div><p className="eyebrow">Vamos cuidar juntos?</p><h2>Seu pet em boas mãos<br /><em>começa aqui.</em></h2><p>Atendimento em Osasco e região, de segunda a sábado, das 8h às 21h.</p></div><div className="contact-actions"><a className="button light" href="https://wa.me/5511933753207" target="_blank" rel="noreferrer"><MessageCircle size={18} /> WhatsApp</a><a className="contact-social" href="https://www.instagram.com/diniz.sitter" target="_blank" rel="noreferrer"><Instagram size={18} /> @diniz.sitter</a></div></div>
      </section>
    </main>
    <footer>
      <div className="brand"><img className="brand-logo brand-logo-footer" src="/logo.svg" alt="Diniz Sitter" width={165} height={42} /></div>
      <nav className="footer-links" aria-label="Links do rodapé"><a href="/politica-de-privacidade">Política de Privacidade</a><a href="/termos-de-uso">Termos de Uso</a><a href="/meus-agendamentos">Minhas reservas</a></nav>
      <span>Feito com carinho em Osasco · 2026</span><span>© Diniz Sitter</span>
    </footer>
  </div>;
}
