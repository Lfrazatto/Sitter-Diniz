import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { useLocation } from "wouter";
import { CalendarDays, Check, ChevronDown, Clock3, Heart, Instagram, MapPin, Menu, MessageCircle, PawPrint, ShieldCheck, Sparkles, Star, X } from "lucide-react";

const services = [
  { id: "viagem", title: "Visita domiciliar", tag: "Para viagens", price: 49, duration: 60, desc: "Alimentação, água, higiene, companhia e fotos do seu pet." },
  { id: "pos", title: "Pós-operatório", tag: "Cuidado especial", price: 54, duration: 60, desc: "Acompanhamento atento seguindo as orientações do veterinário." },
  { id: "fluido", title: "Fluído", tag: "Atendimento pontual", price: 20, duration: 30, desc: "Um cuidado rápido e delicado para manter a rotina do animal." },
  { id: "banho", title: "Banho", tag: "Higiene e carinho", price: 20, duration: 60, desc: "Banho com calma, cuidado e atenção ao jeito de cada pet." },
];
const faqs = [
  ["Quais animais são atendidos?", "Cães, gatos e pássaros. Cada atendimento é adaptado à rotina, porte e personalidade do animal."],
  ["Como funciona a visita domiciliar?", "Você escolhe o serviço, a data e o horário. Durante a visita, seu pet recebe os cuidados combinados e você recebe atualizações."],
  ["Posso cancelar um agendamento?", "Sim. Guarde o código que aparece na confirmação. Em Meus agendamentos, informe o código e o mesmo WhatsApp usado na reserva."],
  ["Como funciona o PIX?", "O QR Code é criado no servidor com a chave configurada pela Mariana. O valor vai direto para a conta vinculada à chave PIX informada no painel."],
];
const iconFor = (id: string) => id === "banho" ? "🫧" : id === "fluido" ? "💧" : id === "pos" ? "🩺" : "🏡";
const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const tomorrow = () => { const date = new Date(Date.now() + 86400000); return date.toISOString().slice(0, 10); };

type Booking = { code: string; customerName: string; phone: string; petName: string; serviceLabel: string; appointmentDate: string; appointmentTime: string; totalCents: number; depositCents: number; status: string; paymentStatus: string };

export default function Home() {
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>(["viagem"]);
  const [quantity, setQuantity] = useState(1);
  const [date, setDate] = useState(tomorrow);
  const [time, setTime] = useState("10:00");
  const [step, setStep] = useState(1);
  const [openFaq, setOpenFaq] = useState(0);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ customerName: "", phone: "", petName: "", petType: "Cão" });
  const [booking, setBooking] = useState<Booking | null>(null);
  const [pixPayload, setPixPayload] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [lookup, setLookup] = useState({ code: "", phone: "" });
  const [foundBooking, setFoundBooking] = useState<Booking | null>(null);
  const [cancelNotice, setCancelNotice] = useState("");

  const total = useMemo(() => selected.reduce((sum, id) => sum + (services.find(s => s.id === id)?.price ?? 0), 0) * quantity, [selected, quantity]);
  const duration = useMemo(() => selected.reduce((sum, id) => sum + (services.find(s => s.id === id)?.duration ?? 0), 0), [selected]);
  const toggleService = (id: string) => setSelected(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  useEffect(() => { if (pixPayload) QRCode.toDataURL(pixPayload, { width: 230, margin: 1, color: { dark: "#392b2d", light: "#ffffff" } }).then(setQrDataUrl).catch(() => setQrDataUrl("")); }, [pixPayload]);

  async function submitBooking() {
    setNotice("");
    try {
      const response = await fetch("/api/bookings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...form, services: selected, quantity, date, time }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível criar o agendamento.");
      setBooking(data.booking);
      setPixPayload(data.pixPayload || "");
      setNotice(data.pixConfigured ? "Aponte a câmera para o QR Code ou copie o PIX copia e cola. O valor do sinal vai direto para a conta cadastrada pela Mariana." : "Seu agendamento foi registrado. A Mariana ainda precisa configurar a chave PIX no painel para liberar o pagamento online.");
      setStep(4);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Não foi possível criar o agendamento."); }
  }

  async function findBooking(event: React.FormEvent) {
    event.preventDefault(); setCancelNotice(""); setFoundBooking(null);
    const response = await fetch(`/api/bookings?code=${encodeURIComponent(lookup.code)}&phone=${encodeURIComponent(lookup.phone)}`);
    const data = await response.json();
    if (!response.ok) return setCancelNotice(data.error || "Agendamento não encontrado.");
    setFoundBooking(data.booking);
  }

  async function cancelBooking() {
    if (!foundBooking) return;
    const response = await fetch("/api/bookings", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(lookup) });
    const data = await response.json();
    setCancelNotice(data.error || data.message || "Agendamento atualizado.");
    if (response.ok) setFoundBooking(data.booking);
  }

  const cancellationPanel = <section className="customer-area section-pad" id="meus-agendamentos"><div><p className="eyebrow">Área do cliente</p><h2>Meus <em>agendamentos.</em></h2><p>Consulte ou cancele uma reserva usando o código da confirmação e o mesmo WhatsApp informado no cadastro.</p></div><div className="customer-card"><form onSubmit={findBooking} className="form-grid"><label>Código da reserva<input value={lookup.code} onChange={e => setLookup({ ...lookup, code: e.target.value.toUpperCase() })} placeholder="DS-XXXXXXXX" required /></label><label>WhatsApp<input value={lookup.phone} onChange={e => setLookup({ ...lookup, phone: e.target.value })} placeholder="(11) 99999-9999" required /></label><button className="button full wide" type="submit">Consultar reserva <span>→</span></button></form>{foundBooking && <div className="lookup-result"><b>{foundBooking.code} · {foundBooking.petName}</b><span>{foundBooking.serviceLabel} · {foundBooking.appointmentDate.split("-").reverse().join("/")} às {foundBooking.appointmentTime}</span><span className={`status ${foundBooking.status === "cancelled" ? "pending" : "confirmed"}`}>{foundBooking.status === "cancelled" ? "Cancelado" : foundBooking.status === "confirmed" ? "Confirmado" : "Aguardando sinal"}</span>{foundBooking.status !== "cancelled" && <button type="button" className="outline-button" onClick={cancelBooking}>Cancelar este agendamento</button>}</div>}{cancelNotice && <p className="inline-notice">{cancelNotice}</p>}</div></section>;

  return <div className="site-shell">
    <header className="topbar"><a className="brand" href="#inicio" aria-label="Diniz Sitter início"><span className="brand-mark"><PawPrint size={19} /></span><span>Diniz <b>Sitter</b></span></a><nav className={mobileOpen ? "nav-links open" : "nav-links"}><a href="#inicio" onClick={() => setMobileOpen(false)}>Início</a><a href="#servicos" onClick={() => setMobileOpen(false)}>Serviços</a><a href="#agendamento" onClick={() => setMobileOpen(false)}>Agendamento</a><a href="#sobre" onClick={() => setMobileOpen(false)}>Sobre mim</a><a href="#duvidas" onClick={() => setMobileOpen(false)}>Dúvidas</a><a href="#contato" onClick={() => setMobileOpen(false)}>Contato</a><a href="/meus-agendamentos" onClick={() => setMobileOpen(false)}>Minhas reservas</a></nav><div className="top-actions"><a className="button button-small" href="#agendamento">Agendar <span>↗</span></a><button className="menu-button" onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X size={20} /> : <Menu size={20} />}</button></div></header>
    <main>
      <section id="inicio" className="hero section-pad"><div className="hero-copy"><p className="eyebrow"><span className="eyebrow-dot" /> Cuidado que deixa o coração tranquilo</p><h1>Seu pet merece cuidado, <em>mesmo quando você estiver longe.</em></h1><p className="hero-sub">Cuidados com carinho, atenção e responsabilidade para o seu melhor amigo continuar bem em casa.</p><div className="hero-actions"><a className="button" href="#agendamento">Quero agendar <span>↗</span></a><a className="text-link" href="#servicos">Conheça os serviços <span>→</span></a></div><div className="hero-trust"><div className="avatar-stack"><span>🐶</span><span>🐱</span><span>🐦</span></div><div><div className="stars">★★★★★ <small>5.0</small></div><p>cuidado próximo em Osasco</p></div></div></div><div className="hero-visual"><div className="hero-image-wrap"><img src="/assets/pets-home.jpg" alt="Cão e gato descansando em casa" /><div className="image-note"><span className="note-icon"><Heart size={16} fill="currentColor" /></span><div><b>Bem cuidados</b><small>e muito amados</small></div></div></div><div className="scribble">cuidado<br /><span>de verdade</span> <Sparkles size={17} /></div></div></section>
      <section className="proof-strip"><div><ShieldCheck size={22} /><span><b>Formação em</b> Auxiliar Veterinária</span></div><div><Heart size={22} /><span><b>Atualizações</b> para você acompanhar</span></div><div><MapPin size={22} /><span><b>Atendimento</b> em Osasco e região</span></div></section>
      <section id="servicos" className="section-pad services-section"><div className="section-heading"><div><p className="eyebrow">Escolha o cuidado ideal</p><h2>Serviços pensados para<br /><em>cada rotina.</em></h2></div><p>Do cuidado diário ao pós-operatório, seu pet recebe atenção de verdade — no conforto da própria casa.</p></div><div className="service-grid">{services.map(service => <article className="service-card" key={service.id}><div className="service-icon">{iconFor(service.id)}</div><div className="service-tag">{service.tag}</div><h3>{service.title}</h3><p>{service.desc}</p><div className="service-meta"><span>A partir de <b>{money(service.price)}</b></span><span><Clock3 size={14} /> {service.duration} min</span></div><button className="card-link" onClick={() => { toggleService(service.id); document.querySelector("#agendamento")?.scrollIntoView({ behavior: "smooth" }); }}>Adicionar ao agendamento <span>↗</span></button></article>)}</div></section>
      <section id="sobre" className="about-section section-pad"><div className="about-photo about-gallery"><div className="about-gallery-track">{[1, 2, 3, 4, 1, 2, 3, 4].map((photo, index) => <img key={`${photo}-${index}`} src={`/assets/mariana-pet-0${photo}.jpeg`} alt={`Mariana cuidando de um paciente ${photo}`} />)}</div><div className="mini-badge"><PawPrint size={16} /> Mariana + seus pacientes</div><span className="gallery-hint">passe o mouse para pausar</span></div><div className="about-copy"><p className="eyebrow">Quem cuida do seu pet</p><h2>Mais que cuidado.<br /><em>Presença.</em></h2><p>Eu sou a Mariana, apaixonada por animais e fundadora da Diniz Sitter. Criei este espaço para que você possa viajar, trabalhar ou simplesmente respirar tranquilo sabendo que seu melhor amigo está em boas mãos.</p><p>Meu trabalho respeita a rotina de cada animal e transforma cada visita em um momento seguro, leve e cheio de carinho.</p><a className="text-link" href="#contato">Vamos conversar <span>→</span></a><div className="signature">Mariana <small>Diniz Sitter</small></div></div></section>
      <section id="agendamento" className="booking-section section-pad"><div className="booking-intro"><p className="eyebrow">Agendamento fácil e seguro</p><h2>Reserve um momento<br /><em>de cuidado.</em></h2><p>Escolha o serviço, veja o horário e receba o QR Code PIX no fim. Leva menos de 2 minutos.</p><div className="booking-steps"><span className={step >= 1 ? "active" : ""}>01 <small>Serviço</small></span><i /><span className={step >= 2 ? "active" : ""}>02 <small>Horário</small></span><i /><span className={step >= 3 ? "active" : ""}>03 <small>Seus dados</small></span></div></div><div className="booking-card"><div className="booking-card-head"><span>Seu agendamento</span><span className="secure-label"><ShieldCheck size={15} /> seguro</span></div>{step === 1 && <div className="booking-body"><label className="field-label">1. Escolha seus serviços</label>{services.map(service => <button className={selected.includes(service.id) ? "pick-row selected" : "pick-row"} key={service.id} onClick={() => toggleService(service.id)}><span className="pick-check">{selected.includes(service.id) && <Check size={15} />}</span><span className="pick-emoji">{iconFor(service.id)}</span><span className="pick-text"><b>{service.title}</b><small>{service.duration} min</small></span><strong>{money(service.price)}</strong></button>)}<div className="quantity-row"><span>Quantidade de atendimentos</span><div><button onClick={() => setQuantity(Math.max(1, quantity - 1))}>−</button><b>{quantity}</b><button onClick={() => setQuantity(quantity + 1)}>+</button></div></div><button className="button full" disabled={!selected.length} onClick={() => setStep(2)}>Escolher data e horário <span>→</span></button></div>}{step === 2 && <div className="booking-body"><div className="back-step" onClick={() => setStep(1)}>← Voltar para serviços</div><label className="field-label">2. Escolha o melhor horário</label><div className="date-time-grid"><label>Data<input type="date" min={tomorrow()} value={date} onChange={e => setDate(e.target.value)} /></label><label>Horário<select value={time} onChange={e => setTime(e.target.value)}>{["08:00", "09:00", "10:00", "11:30", "14:00", "15:30", "17:00", "19:00"].map(t => <option key={t}>{t}</option>)}</select></label></div><div className="availability"><span><i className="available" /> Disponível</span><span><i className="busy" /> Reservado</span><span><i className="closed" /> Indisponível</span></div><div className="time-grid">{["08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "14:00", "14:30", "15:00", "15:30"].map((t, i) => <button key={t} className={i === 2 || i === 5 ? "busy-time" : t === time ? "chosen-time" : ""} disabled={i === 2 || i === 5} onClick={() => setTime(t)}>{t}</button>)}</div><button className="button full" onClick={() => setStep(3)}>Continuar <span>→</span></button></div>}{step === 3 && <div className="booking-body"><div className="back-step" onClick={() => setStep(2)}>← Voltar para horário</div><label className="field-label">3. Seus dados</label><div className="form-grid"><label>Seu nome<input value={form.customerName} onChange={e => setForm({ ...form, customerName: e.target.value })} placeholder="Como podemos te chamar?" required /></label><label>WhatsApp<input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="(11) 99999-9999" required /></label><label>Nome do pet<input value={form.petName} onChange={e => setForm({ ...form, petName: e.target.value })} placeholder="Ex.: Mel" required /></label><label>Animal<select value={form.petType} onChange={e => setForm({ ...form, petType: e.target.value })}><option>Cão</option><option>Gato</option><option>Pássaro</option></select></label></div><div className="summary-box"><div><span>{selected.length} serviço(s) · {quantity} atendimento(s)</span><b>{money(total)}</b></div><small>{date.split("-").reverse().join("/")} às {time} · {duration * quantity} min</small></div><button className="button full" onClick={submitBooking}>Revisar e reservar <span>→</span></button></div>}{step === 4 && <div className="booking-body success-state"><div className="success-icon"><Check size={27} /></div><h3>Reserva criada!</h3><p>{notice}</p>{booking && <div className="summary-box booking-confirm"><div><span>Código da reserva</span><b>{booking.code}</b></div><small>{booking.appointmentDate.split("-").reverse().join("/")} às {booking.appointmentTime} · guarde este código para cancelar</small></div>}{qrDataUrl && <div className="pix-box"><img src={qrDataUrl} alt="QR Code PIX do sinal" /><b>PIX do sinal · {money((booking?.depositCents || 0) / 100)}</b><textarea readOnly value={pixPayload} aria-label="PIX copia e cola" onFocus={e => e.currentTarget.select()} /><small>O QR Code e o copia e cola são gerados pelo servidor para a chave cadastrada pela Mariana.</small></div>}<a className="button full" href="https://wa.me/5511933753207" target="_blank" rel="noreferrer">Falar no WhatsApp <MessageCircle size={17} /></a></div>}<div className="booking-total"><span>Total estimado <small>· sinal de 30% para reservar</small></span><b>{money(total)}</b></div></div></section>
      {location === "/meus-agendamentos" && cancellationPanel}
      <section id="duvidas" className="faq-section section-pad"><div><p className="eyebrow">Dúvidas frequentes</p><h2>Tudo bem<br /><em>explicadinho.</em></h2><p className="faq-note">Ainda ficou alguma dúvida? <a href="#contato">Manda uma mensagem</a>, vou adorar ajudar.</p></div><div className="faq-list">{faqs.map(([q, a], i) => <div className={openFaq === i ? "faq-item open" : "faq-item"} key={q}><button onClick={() => setOpenFaq(openFaq === i ? -1 : i)}><span>{q}</span><ChevronDown size={18} /></button>{openFaq === i && <p>{a}</p>}</div>)}</div></section>
      <section id="contato" className="contact-section section-pad"><div className="contact-card"><div><p className="eyebrow">Vamos cuidar juntos?</p><h2>Seu pet em boas mãos<br /><em>começa aqui.</em></h2><p>Atendimento em Osasco e região, de segunda a sábado, das 8h às 21h.</p></div><div className="contact-actions"><a className="button light" href="https://wa.me/5511933753207" target="_blank" rel="noreferrer"><MessageCircle size={18} /> WhatsApp</a><a className="contact-social" href="#inicio"><Instagram size={18} /> @diniz.sitter</a></div></div></section>
    </main><footer><div className="brand"><span className="brand-mark"><PawPrint size={17} /></span><span>Diniz <b>Sitter</b></span></div><span>Feito com carinho em Osasco · 2026</span><span>© Diniz Sitter</span></footer>
  </div>;
}
