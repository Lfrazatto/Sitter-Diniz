import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { CalendarDays, Camera, ChevronDown, ClipboardCheck, Footprints, Heart, Instagram, MapPin, Menu, MessageCircle, PawPrint, ShieldCheck, Sparkles, Stethoscope, Utensils, House, X } from "lucide-react";
import { useSeo } from "@/hooks/useSeo";
import BookingWizard from "@/components/booking/BookingWizard";
import { formatDate, loadSaved, readApiResponse, type Booking, type SavedBooking } from "@/lib/booking";

const faqs = [
  ["Quais animais são atendidos?", "Cães, gatos e pássaros. Cada atendimento é adaptado à rotina, porte e personalidade do animal."],
  ["Como funciona a visita domiciliar?", "Você escolhe o serviço, a data e quantos horários quiser no mesmo dia. Durante cada visita, seu pet recebe os cuidados combinados e você recebe atualizações."],
  ["Posso agendar mais de um horário no mesmo dia?", "Sim. Na etapa de horário você pode marcar vários horários para a mesma data — por exemplo 09:00 e 17:00 — e o valor é calculado por visita."],
  ["Quando minha reserva é confirmada?", "A reserva só é gerada depois que o pagamento integral é conferido pela Mariana. Antes disso o horário fica apenas segurado por 30 minutos."],
  ["Como funciona o pagamento?", "Depois de escolher os serviços e os horários, você é levado ao checkout seguro da InfinitePay e paga com Pix ou cartão de crédito em até 12x. A reserva é confirmada automaticamente depois que o backend valida o pagamento na InfinitePay."],
  ["Posso cancelar um agendamento?", "Sim. Em Minhas reservas, informe o código da reserva e o WhatsApp usado no cadastro. Reservas feitas neste mesmo navegador aparecem automaticamente para consulta e cancelamento."],
];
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

export default function Home() {
  const [location] = useLocation();
  useSeo({
    title: "Diniz Sitter — Pet sitter em Osasco | Visita domiciliar e cuidado em casa",
    description: "Pet sitter em Osasco e região: visita domiciliar, alimentação, banho, passeios e cuidados especiais para cães, gatos e aves. Agende online com Pix ou cartão.",
    path: location === "/meus-agendamentos" ? "/meus-agendamentos" : "/",
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);
  const [lookup, setLookup] = useState({ code: "", phone: "" });
  const [foundBooking, setFoundBooking] = useState<Booking | null>(null);
  const [saved, setSaved] = useState<SavedBooking[]>([]);
  const [savedDetails, setSavedDetails] = useState<Booking[]>([]);
  const [cancelNotice, setCancelNotice] = useState("");

  useEffect(() => { setSaved(loadSaved()); }, []);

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
      <BookingWizard onSaved={() => setSaved(loadSaved())} />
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
