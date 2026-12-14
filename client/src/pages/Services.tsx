import { useEffect, useState } from "react";
import { useSeo } from "@/hooks/useSeo";
import { ArrowLeft, CalendarDays, Footprints, Heart, House, PawPrint, Sparkles, Stethoscope, Utensils } from "lucide-react";

const catalog = [
  { id: "viagem", title: "Visita domiciliar", category: "Atendimentos", icon: House, text: "Alimentação, água, higiene, companhia e fotos do seu pet." },
  { id: "pos", title: "Pós-operatório", category: "Atendimentos", icon: Stethoscope, text: "Acompanhamento atento seguindo as orientações do veterinário." },
  { id: "fluido", title: "Fluido terapia", category: "Atendimentos", icon: Sparkles, text: "Administração de fluido com técnica e calma, conforme orientação veterinária." },
  { id: "banho", title: "Banho simples", category: "Atendimentos", icon: Sparkles, text: "Banho simples, com calma e atenção ao jeito de cada pet." },
  { id: "alimentacao", title: "Alimentação e hidratação", category: "Rotina e bem-estar", icon: Utensils, text: "Comida conforme a rotina, água fresca, potes higienizados e petiscos autorizados." },
  { id: "higiene", title: "Higiene e limpeza", category: "Rotina e bem-estar", icon: Sparkles, text: "Limpeza do ambiente, tapetes, fezes, urina e caixas de areia." },
  { id: "passeios", title: "Passeios e atividades", category: "Atividades", icon: Footprints, text: "Passeios combinados, exercícios e atividades adequadas ao seu pet." },
  { id: "especiais", title: "Cuidados especiais", category: "Cuidados especiais", icon: Heart, text: "Medicamentos orientados, atenção a idosos e observação de alterações." },
];

const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

type Price = { id: string; priceCents: number; duration: number };

export default function Services() {
  useSeo({ title: "Serviços e preços — Diniz Sitter | Pet sitter em Osasco", description: "Visita domiciliar, pós-operatório, fluido terapia, banho, alimentação, higiene, passeios e cuidados especiais com preços transparentes em Osasco.", path: "/servicos" });
  const [prices, setPrices] = useState<Price[]>([]);
  useEffect(() => { fetch("/api/settings").then(response => response.ok ? response.json() : null).then(data => setPrices(data?.services || [])).catch(() => undefined); }, []);
  const servicePrice = (id: string) => prices.find(item => item.id === id);
  return <div className="site-shell services-page">
    <header className="topbar"><a className="brand" href="/" aria-label="Diniz Sitter início"><img className="brand-logo" src="/logo.svg" alt="Diniz Sitter" /></a><nav className="nav-links"><a href="/">Início</a><a className="active" href="/servicos">Serviços</a><a href="/?#pets">Pets</a><a href="/?#sobre">Sobre mim</a><a href="/?#contato">Contato</a></nav><a className="button button-small" href="/#agendamento">Agendar <span>↗</span></a></header>
    <main>
      <section className="services-hero section-pad"><a className="back-link" href="/"><ArrowLeft size={15} /> Voltar para a página inicial</a><p className="eyebrow"><span className="eyebrow-dot" /> Cuidado feito sob medida</p><h1>Conheça nossos <em>serviços.</em></h1><p>Escolha o cuidado que combina com a rotina do seu pet. Os valores abaixo são atualizados pelo painel da Mariana e o pagamento é feito pelo valor integral no checkout seguro da InfinitePay, com Pix ou cartão de crédito.</p></section>
      <section className="service-catalog-section section-pad"><div className="service-page-grid">{catalog.map(service => { const Icon = service.icon; const current = servicePrice(service.id); return <article className="service-page-card" key={service.id}><span className="service-page-icon"><Icon size={21} /></span><span className="service-page-category">{service.category}</span><h2>{service.title}</h2><p>{service.text}</p><div className="service-page-meta"><b>{current ? money(current.priceCents) : "Consulte"}</b><span>{current ? `${current.duration} min` : "atendimento"}</span></div><a className="outline-button" href={`/?service=${service.id}#agendamento`}><CalendarDays size={15} /> Agendar este serviço</a></article>; })}</div></section>
      <section className="service-page-note section-pad"><PawPrint size={22} /><div><h2>Precisa de um cuidado personalizado?</h2><p>Converse com a Mariana pelo WhatsApp para combinar a melhor rotina para o seu pet.</p></div><a className="button" href="https://wa.me/5511933753207" target="_blank" rel="noreferrer">Falar no WhatsApp <span>↗</span></a></section>
    </main><footer><div className="brand"><img className="brand-logo brand-logo-footer" src="/logo.svg" alt="Diniz Sitter" /></div><span>Feito com carinho em Osasco · 2026</span><span>© Diniz Sitter</span></footer>
  </div>;
}
