import { useState } from "react";
import { Link } from "wouter";
import { ArrowRight, ArrowUpRight, CalendarDays, Camera, Clock3, MapPin, ShieldCheck } from "lucide-react";
import { useSeo } from "@/hooks/useSeo";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import Reveal from "@/components/site/Reveal";
import { catalogForPrices, money } from "@/lib/catalog";
import { useCommercialPricing, useServicePrices } from "@/lib/prices";
import { servicesContent } from "@/lib/servicesContent";
import { track } from "@/lib/analytics";

const facts = [
  { icon: ShieldCheck, text: "Formação em Auxiliar Veterinária" },
  { icon: Camera, text: "Atualizações durante as visitas" },
  { icon: MapPin, text: "Osasco e região" },
];

export default function Services() {
  useSeo({
    title: "Serviços — Diniz Sitter | Pet sitter em Osasco e região",
    description: "Visita domiciliar, higiene, banho, passeios, pós-operatório e cuidados especiais. Confira os valores atualizados e agende com Pix ou cartão.",
    path: "/servicos",
  });
  const prices = useServicePrices();
  const commercial = useCommercialPricing();
  const activeCatalog = catalogForPrices(prices);
  const [region, setRegion] = useState({ cep: "", neighborhood: "" });

  const servicePrice = (id: string) => prices.find(item => item.id === id);

  return <div className="site-shell">
    <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
    <SiteHeader />
    <main id="conteudo">
      <section className="ds-services-hero">
        <div className="ds-wrap">
          <Reveal>
            <p className="ds-eyebrow"><span /> Cuidado sob medida</p>
            <h1>Serviços para cada <em>rotina.</em></h1>
            <p className="ds-lead">Escolha o cuidado que combina com o seu pet. Os valores vêm do painel da Mariana e são atualizados automaticamente; o pagamento é feito no checkout seguro da InfinitePay, com Pix ou cartão.</p>
            <div className="ds-hero-actions">
              <a className="ds-btn" href="/#agendamento">Agendar atendimento <ArrowUpRight size={16} aria-hidden="true" /></a>
              <a className="ds-btn ds-btn-ghost" href="/">Voltar ao início <ArrowRight size={16} aria-hidden="true" /></a>
            </div>
            <ul className="ds-facts">{facts.map(({ icon: Icon, text }) => <li key={text}><Icon size={16} aria-hidden="true" /> {text}</li>)}</ul>
          </Reveal>
        </div>
      </section>

      <section className="ds-section ds-catalog">
        <div className="ds-wrap">
          <div className="ds-service-grid">
            {activeCatalog.map((service, index) => {
              const current = servicePrice(service.id);
              const Icon = service.icon;
              const detailSlug = servicesContent.find(entry => entry.id === service.id)?.slug;
              return <Reveal key={service.id} delay={index * 55}>
                <article className="ds-service-card is-tall">
                  <div className="ds-service-top">
                    <span className="ds-service-icon"><Icon size={21} aria-hidden="true" /></span>
                    <span className="ds-service-tag">{service.category}</span>
                  </div>
                  <h2>{detailSlug ? <Link href={`/servicos/${detailSlug}`}>{service.title}</Link> : service.title}</h2>
                  <p>{service.text}</p>
                  <div className="ds-service-meta">
                    <b>{current ? money(current.priceCents) : "Consulte"}</b>
                    <span><Clock3 size={13} aria-hidden="true" /> {current ? `${current.duration} min · serviço, sem locomoção` : "valor no agendamento"}</span>
                  </div>
                  <div className="ds-service-links">
                    {detailSlug
                      ? <Link className="ds-service-link" href={`/servicos/${detailSlug}`}>Ver detalhes <ArrowRight size={14} aria-hidden="true" /></Link>
                      : <span className="ds-service-link">Serviço personalizado</span>}
                    <a className="ds-service-link" href={`/?service=${service.id}#agendamento`}>
                      <CalendarDays size={15} aria-hidden="true" /> Agendar
                    </a>
                  </div>
                </article>
              </Reveal>;
            })}
          </div>
          <Reveal>
            <p className="ds-catalog-note"><b>Locomoção avulsa: {money(commercial.travelFeeCents)} por visita</b>, incluindo ida e volta. Se combinar vários serviços na mesma visita, a locomoção é cobrada uma só vez. O total avulso é calculado no agendamento.</p>
          </Reveal>
        </div>
      </section>

      <section className="ds-section ds-packages" id="pacotes" aria-labelledby="titulo-pacotes">
        <div className="ds-wrap">
          <Reveal>
            <div className="ds-section-head"><div><p className="ds-eyebrow"><span /> Acompanhamento contínuo</p><h2 id="titulo-pacotes">Pacotes semanais <em>e mensais.</em></h2></div><p>Mais praticidade e tranquilidade para você e seu pet, com acompanhamento durante todo o período contratado.</p></div>
          </Reveal>
          <div className="ds-package-grid">
            {["viagem", "pos", "passeios", "fluido", "especiais"].map((id) => {
              const service = activeCatalog.find(item => item.id === id);
              const amounts = commercial.packagePricesCents[id] || [];
              if (!service) return null;
              const Icon = service.icon;
              return <article className="ds-package-card" key={id}>
                <div className="ds-package-title"><span className="ds-service-icon"><Icon size={19} aria-hidden="true" /></span><div><h3>{service.title}</h3><span>2 visitas por dia · todos os dias</span></div></div>
                <span className="ds-package-badge">LOCOMOÇÃO INCLUSA</span>
                <div className="ds-package-periods">{amounts.map((cents, index) => <div className="ds-package-period" key={index}><span>{index + 1} {index ? "semanas" : "semana"} · {(index + 1) * 7} dias</span><b>{money(cents)}</b><small>{(index + 1) * 14} visitas no total</small><a href={`/?mode=package&service=${id}&weeks=${index + 1}#agendamento`}>Solicitar este pacote</a></div>)}</div>
                <p>Ida e volta inclusas durante o período. Pacotes podem incluir domingos, das 8h às 15h, conforme capacidade da agenda. Horários combinados com a Mariana antes de confirmar; sem pagamento ou bloqueio da agenda nesta etapa.</p>
              </article>;
            })}
          </div>
          <div className="ds-package-notes"><p><b>Frequência diferente de 2 visitas/dia ou visitas extras?</b> O preço do pacote muda e precisa ser confirmado pela Mariana; não estimamos valores automaticamente.</p><p>Banho simples não possui pacote. Os pacotes apresentados consideram 2 visitas por dia durante todos os dias do período contratado.</p></div>
        </div>
      </section>


      <section className="ds-section" id="regioes" aria-labelledby="titulo-regioes">
        <div className="ds-wrap ds-region">
          <Reveal>
            <div>
              <p className="ds-eyebrow"><span /> Onde atendemos</p>
              <h2 id="titulo-regioes">Osasco e região, <em>com deslocamento combinado.</em></h2>
              <p>O atendimento domiciliar é feito em Osasco e em cidades vizinhas. Cada bairro e endereço é confirmado antes da reserva, considerando distância, tempo de deslocamento e a agenda do dia — assim ninguém é surpreendido com taxa ou horário inviável.</p>
              <ul className="ds-facts">
                <li><MapPin size={16} aria-hidden="true" /> Osasco: atendimento confirmado, com bairros e deslocamento combinados no agendamento</li>
                <li><MapPin size={16} aria-hidden="true" /> Outras cidades da região: consulte a disponibilidade antes de reservar</li>
              </ul>
            </div>
          </Reveal>
          <Reveal delay={80}>
            <form className="ds-region-form" onSubmit={(event) => {
              event.preventDefault();
              track("region_lookup", { has_cep: Boolean(region.cep), has_neighborhood: Boolean(region.neighborhood) });
              const message = `Oi, Mariana! Vi o site do Diniz Sitter e gostaria de saber se você atende meu endereço. Meu CEP é ${region.cep || "não informado"} e o bairro é ${region.neighborhood || "não informado"}.`;
              window.open(`https://wa.me/5511933753207?text=${encodeURIComponent(message)}`, "_blank", "noopener");
            }}>
              <h3>Consulte seu bairro</h3>
              <label>CEP<input inputMode="numeric" value={region.cep} onChange={(event) => setRegion({ ...region, cep: event.target.value.replace(/\D/g, "").slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2") })} placeholder="06000-000" maxLength={9} /></label>
              <label>Bairro e cidade<input value={region.neighborhood} onChange={(event) => setRegion({ ...region, neighborhood: event.target.value.slice(0, 80) })} placeholder="Ex.: Centro, Osasco" /></label>
              <button type="submit" className="ds-btn">Consultar pelo WhatsApp <ArrowUpRight size={16} aria-hidden="true" /></button>
              <p>A consulta abre uma conversa com o CEP e o bairro preenchidos. Nenhum bairro é prometido sem confirmação da Mariana.</p>
            </form>
          </Reveal>
        </div>
      </section>
      <section className="ds-section ds-contact">
        <div className="ds-wrap">
          <Reveal>
            <div className="ds-contact-card">
              <div>
                <p className="ds-eyebrow"><span /> Pronto para agendar?</p>
                <h2>Escolha o serviço e <em>reserve o horário.</em></h2>
                <p>Até 6 horários no mesmo dia, pagamento por Pix ou cartão e confirmação após validação no gateway.</p>
              </div>
              <div className="ds-contact-actions">
                <a className="ds-btn ds-btn-light" href="/#agendamento">Ir para o agendamento <ArrowUpRight size={16} aria-hidden="true" /></a>
                <a className="ds-contact-link" href="/meus-agendamentos">Já tenho uma reserva <ArrowRight size={15} aria-hidden="true" /></a>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </main>
    <SiteFooter />
  </div>;
}
