import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowRight, ArrowUpRight, CalendarDays, Camera, ChevronDown, ClipboardCheck,
  Clock3, Heart, Instagram, MapPin, MessageCircle, PawPrint, ShieldCheck, Stethoscope,
} from "lucide-react";
import { useSeo } from "@/hooks/useSeo";
import BookingWizard from "@/components/booking/BookingWizard";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import Reveal from "@/components/site/Reveal";
import CountUp from "@/components/site/CountUp";
import { catalog, money } from "@/lib/catalog";
import { useServicePrices } from "@/lib/prices";
import { servicesContent } from "@/lib/servicesContent";



const processSteps = [
  { icon: MessageCircle, title: "Primeiro contato", text: "Você conta quem é o seu pet, a rotina e o que precisa enquanto estiver fora." },
  { icon: CalendarDays, title: "Visitas combinadas", text: "Definimos juntas a quantidade de visitas, os horários e a duração de cada uma." },
  { icon: ClipboardCheck, title: "Rotina mapeada", text: "Alimentação, medicamentos, manias e particularidades ficam registrados antes da primeira visita." },
  { icon: Heart, title: "Cuidado em casa", text: "O atendimento acontece no ambiente seguro do pet, seguindo o que foi combinado." },
  { icon: Camera, title: "Atualizações para você", text: "Fotos, vídeos e recados chegam durante os atendimentos para você acompanhar de longe." },
];

const differentiators = [
  { icon: Stethoscope, title: "Formação em Auxiliar Veterinária", text: "Repertório técnico para observar sinais, seguir orientações e agir com segurança." },
  { icon: PawPrint, title: "Atendimento individualizado", text: "Cada visita é planejada para o jeito, o porte e o ritmo do seu pet." },
  { icon: ShieldCheck, title: "Rotina respeitada", text: "Comida, água, passeios e descanso seguem os hábitos que o animal já conhece." },
  { icon: Camera, title: "Atualizações durante as visitas", text: "Você recebe fotos, vídeos e recados enquanto estiver fora." },
  { icon: MapPin, title: "Perto de você", text: "Atendimento domiciliar em Osasco e região, de segunda a sexta e aos sábados." },
];

const featured = ["viagem", "pos", "banho", "passeios"];

const faqs = [
  ["Quais animais são atendidos?", "Cães, gatos, aves e pequenos animais. Cada atendimento é adaptado à rotina, porte e personalidade do pet."],
  ["Como funciona a visita domiciliar?", "Você escolhe o serviço, a data e quantos horários quiser no mesmo dia. Durante cada visita, seu pet recebe os cuidados combinados e você recebe atualizações."],
  ["Posso agendar mais de um horário no mesmo dia?", "Sim. Na etapa de horário você pode marcar até 6 horários para a mesma data — por exemplo 09:00 e 17:00 — e o valor é calculado por visita."],
  ["Quando minha reserva é confirmada?", "A reserva só é gerada depois que o pagamento integral é conferido pela Mariana. Antes disso o horário fica apenas segurado por 30 minutos."],
  ["Como funciona o pagamento?", "Depois de escolher os serviços e os horários, você é levado ao checkout seguro da InfinitePay e paga com Pix ou cartão de crédito em até 12x. A reserva é confirmada automaticamente depois que o backend valida o pagamento na InfinitePay."],
  ["Posso cancelar um agendamento?", "Sim. Em Minhas reservas, informe o código da reserva e o WhatsApp usado no cadastro. Reservas feitas neste mesmo navegador aparecem automaticamente para consulta e cancelamento."],
];

const trustPoints = [
  { icon: Stethoscope, title: "Formação verificável", text: "Auxiliar Veterinária — base para cuidar com técnica e calma." },
  { icon: ShieldCheck, title: "Pagamento pelo gateway", text: "Checkout InfinitePay com Pix ou cartão; a reserva é confirmada após validação." },
  { icon: Clock3, title: "Horário segurado por 30 minutos", text: "Tempo para concluir o pagamento sem perder o horário escolhido." },
  { icon: CalendarDays, title: "Consulta pelo código da reserva", text: "Acompanhe ou cancele em Minhas reservas a qualquer momento." },
];

export default function Home() {
  const [location] = useLocation();
  useSeo({
    title: "Diniz Sitter — Pet sitter em Osasco | Visita domiciliar e cuidado em casa",
    description: "Pet sitter em Osasco e região: visita domiciliar, alimentação, banho, passeios e cuidados especiais para cães, gatos e pequenos animais. Agende online com Pix ou cartão.",
    path: "/",
  });
  const prices = useServicePrices();
  const [openFaq, setOpenFaq] = useState(0);
  function selectService(event: React.MouseEvent<HTMLAnchorElement>, id: string) {
    if (location !== "/") return;
    event.preventDefault();
    window.dispatchEvent(new CustomEvent("ds:select-service", { detail: id }));
    window.history.replaceState(null, "", `/?service=${id}#agendamento`);
  }

  const servicePrice = (id: string) => prices.find(item => item.id === id);
  return <div className="site-shell">
    <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
    <SiteHeader />
    <main id="conteudo">
      <section className="ds-hero" id="inicio">
        <div className="ds-wrap ds-hero-grid">
          <div className="ds-hero-copy">
            <p className="ds-eyebrow"><span /> Pet sitter em Osasco e região</p>
            <h1>Seu pet cuidado com carinho, <em>mesmo quando você não está por perto.</em></h1>
            <p className="ds-lead">Cuidado domiciliar para cães, gatos e pequenos animais em Osasco e região.</p>
            <div className="ds-hero-actions ds-hero-actions-home">
              <a className="ds-btn ds-btn-lg" href="#agendamento">Agendar atendimento <ArrowUpRight size={17} aria-hidden="true" /></a>
              <a className="ds-btn ds-btn-ghost ds-btn-lg" href="/servicos">Conheça nossos serviços <ArrowRight size={16} aria-hidden="true" /></a>
            </div>
            <ul className="ds-hero-meta">
              <li><ShieldCheck size={17} aria-hidden="true" /><span>Formação em<br /><b>Auxiliar Veterinária</b></span></li>
              <li><Camera size={17} aria-hidden="true" /><span>Atualizações<br /><b>durante as visitas</b></span></li>
              <li><MapPin size={17} aria-hidden="true" /><span>Osasco e região<br /><b>atendimento domiciliar</b></span></li>
            </ul>
          </div>
          <div className="ds-hero-visual">
            <div className="ds-hero-frame">
              <img src="/assets/pets-home.webp" alt="Cão e gato descansando em casa" width={612} height={408} fetchPriority="high" decoding="async" />
            </div>
            <div className="ds-hero-tag"><MapPin size={14} aria-hidden="true" /> Osasco · SP</div>
            <div className="ds-float-card">
              <span><PawPrint size={18} aria-hidden="true" /></span>
              <div><b>Rotina respeitada</b><small>Cada pet no seu próprio ritmo</small></div>
            </div>
          </div>
        </div>
      </section>

      <section className="ds-metrics" aria-label="Números do atendimento">
        <div className="ds-wrap ds-metrics-grid">
          <div><strong><CountUp value={catalog.length} /></strong><span>serviços para escolher</span></div>
          <div><strong><CountUp value={10} /></strong><span>tipos de pets atendidos</span></div>
          <div><strong><CountUp value={19} /></strong><span>horários seg–sex, 8h às 19h</span></div>
          <div><strong>8h–15h</strong><span>sábado, com último início às 15h</span></div>
        </div>
      </section>

      <section className="ds-section ds-services" id="servicos">
        <div className="ds-wrap">
          <Reveal>
            <div className="ds-section-head">
              <div>
                <p className="ds-eyebrow"><span /> Cuidado sob medida</p>
                <h2>Serviços para cada <em>rotina.</em></h2>
              </div>
              <p>Quatro dos cuidados mais procurados, com valores que vêm direto do painel da Mariana. O catálogo completo fica disponível no agendamento e na página de serviços.</p>
            </div>
          </Reveal>
          <div className="ds-service-grid">
            {featured.map((id, index) => {
              const service = catalog.find((item) => item.id === id) || catalog[0];
              const current = servicePrice(service.id);
              const Icon = service.icon;
              return <Reveal key={service.id} delay={index * 60}>
                <article className="ds-service-card">
                  <div className="ds-service-top">
                    <span className="ds-service-icon"><Icon size={21} aria-hidden="true" /></span>
                    <span className="ds-service-tag">{service.category}</span>
                  </div>
                  <h3><Link href={`/servicos/${servicesContent.find(entry => entry.id === service.id)?.slug || ""}`}>{service.title}</Link></h3>
                  <p>{service.text}</p>
                  <div className="ds-service-meta">
                    <b>{current ? money(current.priceCents) : "Consulte"}</b>
                    <span><Clock3 size={13} aria-hidden="true" /> {current ? `${current.duration} min` : "atendimento"}</span>
                  </div>
                  <a className="ds-service-link" href={`/?service=${service.id}#agendamento`} onClick={event => selectService(event, service.id)}>
                    Selecionar e agendar <ArrowUpRight size={15} aria-hidden="true" />
                  </a>
                </article>
              </Reveal>;
            })}
          </div>
          <Reveal>
            <div className="ds-service-foot">
              <p><b>Precisa de algo diferente?</b> Alimentação, higiene, fluido terapia e cuidados especiais também estão disponíveis no agendamento.</p>
              <a className="ds-btn ds-btn-ghost" href="/servicos">Ver todos os serviços <ArrowRight size={16} aria-hidden="true" /></a>
            </div>
          </Reveal>
        </div>
      </section>



      <section className="ds-section ds-process" id="como-funciona">
        <div className="ds-wrap">
          <Reveal>
            <div className="ds-section-head">
              <div>
                <p className="ds-eyebrow"><span /> Como funciona</p>
                <h2>Do primeiro contato <em>às atualizações.</em></h2>
              </div>
              <p>Um processo simples para deixar tudo combinado antes da primeira visita — sem pressa e sem surpresas.</p>
            </div>
          </Reveal>
          <div className="ds-process-grid" role="list">
            {processSteps.map(({ icon: Icon, title, text }, index) => <Reveal key={title} delay={index * 60}>
              <div className="ds-process-step" role="listitem">
                <span className="ds-process-number">0{index + 1}</span>
                <span className="ds-process-icon"><Icon size={20} aria-hidden="true" /></span>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </Reveal>)}
          </div>
        </div>
      </section>

      <BookingWizard />

      <section className="ds-section ds-about" id="sobre">
        <div className="ds-wrap ds-about-grid">
          <Reveal className="ds-about-gallery">
            <div className="ds-about-photo is-main">
              <img src="/assets/mariana-pet-01.webp" alt="Mariana cuidando de um pet durante um atendimento" width={700} height={933} loading="lazy" decoding="async" />
            </div>
            <div className="ds-about-photo is-small">
              <img src="/assets/mariana-pet-02.webp" alt="Mariana ao lado de um paciente atendido pela Diniz Sitter" width={700} height={933} loading="lazy" decoding="async" />
            </div>
            <span className="ds-about-badge"><PawPrint size={15} aria-hidden="true" /> Mariana + seus pacientes</span>
          </Reveal>
          <Reveal delay={80} className="ds-about-copy">
            <p className="ds-eyebrow"><span /> Quem cuida do seu pet</p>
            <h2>Mais que cuidado. <em>Presença.</em></h2>
            <p>Eu sou a Mariana, apaixonada por animais e fundadora da Diniz Sitter. Criei este espaço para que você possa viajar, trabalhar ou simplesmente respirar tranquilo sabendo que seu melhor amigo está em boas mãos.</p>
            <p>Sou formada em Auxiliar Veterinária e meu trabalho respeita a rotina de cada animal, transformando cada visita em um momento seguro, leve e cheio de carinho.</p>
            <ul className="ds-about-points">
              <li><Stethoscope size={17} aria-hidden="true" /> Formação em Auxiliar Veterinária</li>
              <li><Heart size={17} aria-hidden="true" /> Cuidado individual, no ambiente do pet</li>
              <li><MapPin size={17} aria-hidden="true" /> Atendimento em Osasco e região</li>
            </ul>
            <div className="ds-about-actions">
              <a className="ds-btn" href="#agendamento">Agendar com a Mariana <ArrowUpRight size={16} aria-hidden="true" /></a>
              <a className="ds-link" href="https://www.instagram.com/diniz.sitter" target="_blank" rel="noreferrer"><Instagram size={16} aria-hidden="true" /> @diniz.sitter</a>
            </div>
            <div className="ds-signature">Mariana <small>Diniz Sitter</small></div>
          </Reveal>
        </div>
      </section>

      <section className="ds-section ds-diff" id="diferenciais">
        <div className="ds-wrap">
          <Reveal>
            <div className="ds-section-head">
              <div>
                <p className="ds-eyebrow"><span /> Diferenciais</p>
                <h2>Presença que traz <em>tranquilidade.</em></h2>
              </div>
              <p>O pet fica no ambiente em que já se sente seguro, com hábitos e cuidados combinados com a família.</p>
            </div>
          </Reveal>
          <div className="ds-diff-grid">
            {differentiators.map(({ icon: Icon, title, text }, index) => <Reveal key={title} delay={index * 55}>
              <article className="ds-diff-card">
                <span className="ds-diff-icon"><Icon size={20} aria-hidden="true" /></span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            </Reveal>)}
          </div>
          <Reveal>
            <div className="ds-vet-note">
              <Stethoscope size={22} aria-hidden="true" />
              <p><b>Responsabilidade em cada visita.</b> O serviço de pet sitter não substitui consultas, diagnósticos ou procedimentos veterinários. Em caso de necessidade, o tutor é avisado para buscar atendimento profissional.</p>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="ds-section ds-trust" id="confianca">
        <div className="ds-wrap ds-trust-grid">
          <Reveal className="ds-trust-copy">
            <p className="ds-eyebrow"><span /> Confiança</p>
            <h2>Confiança que <em>se confere.</em></h2>
            <p>Antes de deixar seu pet aos cuidados da Diniz Sitter, você pode verificar cada compromisso do atendimento. Depoimentos de tutores serão publicados aqui à medida que forem autorizados — nenhum relato fictício é exibido.</p>
            <a className="ds-btn ds-btn-ghost" href="https://wa.me/5511933753207" target="_blank" rel="noreferrer"><MessageCircle size={16} aria-hidden="true" /> Conversar no WhatsApp</a>
          </Reveal>
          <div className="ds-trust-list">
            {trustPoints.map(({ icon: Icon, title, text }, index) => <Reveal key={title} delay={index * 60}>
              <div className="ds-trust-item">
                <span><Icon size={18} aria-hidden="true" /></span>
                <div><b>{title}</b><p>{text}</p></div>
              </div>
            </Reveal>)}
          </div>
        </div>
      </section>



      <section className="ds-section ds-faq" id="duvidas">
        <div className="ds-wrap ds-faq-grid">
          <Reveal className="ds-faq-copy">
            <p className="ds-eyebrow"><span /> Dúvidas frequentes</p>
            <h2>Tudo bem <em>explicadinho.</em></h2>
            <p className="ds-lead-sm">Ainda ficou alguma dúvida? <a className="ds-link-inline" href="#contato">Manda uma mensagem</a>, vou adorar ajudar.</p>
          </Reveal>
          <div className="ds-faq-list">
            {faqs.map(([question, answer], index) => <div className={`ds-faq-item ${openFaq === index ? "is-open" : ""}`} key={question}>
              <button type="button" aria-expanded={openFaq === index} onClick={() => setOpenFaq(openFaq === index ? -1 : index)}>
                <span>{question}</span><ChevronDown size={18} aria-hidden="true" />
              </button>
              <div className="ds-faq-answer" hidden={openFaq !== index}><p>{answer}</p></div>
            </div>)}
          </div>
        </div>
      </section>

      <section className="ds-section ds-contact" id="contato">
        <div className="ds-wrap">
          <Reveal>
            <div className="ds-contact-card">
              <div>
                <p className="ds-eyebrow"><span /> Vamos cuidar juntos?</p>
                <h2>Seu pet em boas mãos <em>começa aqui.</em></h2>
                <p>Atendimento em Osasco e região: segunda a sexta, das 8h às 19h; sábado, das 8h às 15h. Domingo fechado.</p>
              </div>
              <div className="ds-contact-actions">
                <a className="ds-btn ds-btn-light" href="https://wa.me/5511933753207" target="_blank" rel="noreferrer"><MessageCircle size={18} aria-hidden="true" /> WhatsApp</a>
                <a className="ds-contact-social" href="https://www.instagram.com/diniz.sitter" target="_blank" rel="noreferrer"><Instagram size={18} aria-hidden="true" /> @diniz.sitter</a>
                <a className="ds-contact-link" href="#agendamento">Agendar atendimento <ArrowUpRight size={15} aria-hidden="true" /></a>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </main>
    <SiteFooter />
  </div>;
}
