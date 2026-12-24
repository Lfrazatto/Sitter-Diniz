import { useEffect, useState, type FormEvent } from "react";
import { Archive, Plus, RotateCcw, ShieldCheck } from "lucide-react";

type Service = { id: string; title: string; priceCents: number; duration: number; active: boolean };
type CommercialPricing = { travelFeeCents: number; packagePricesCents: Record<string, number[]>; packageTravelIncluded: true };
const defaultCommercialPricing: CommercialPricing = {
  travelFeeCents: 5000,
  packageTravelIncluded: true,
  packagePricesCents: {
    viagem: [68600, 137200, 205800, 274400],
    pos: [75600, 151200, 226800, 302400],
    passeios: [56000, 112000, 168000, 224000],
    fluido: [84000, 168000, 252000, 336000],
    especiais: [63000, 126000, 189000, 252000],
  },
};
const packageNames: Record<string, string> = { viagem: "Visita domiciliar", pos: "Cuidados pós-operatórios", passeios: "Passeios e atividades", fluido: "Fluidoterapia", especiais: "Cuidados especiais" };

const serviceIdFromTitle = (title: string) => title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);

export default function ServicesAdminPanel({ setNotice }: { setNotice: (notice: string) => void }) {
  const [services, setServices] = useState<Service[]>([]);
  const [commercialPricing, setCommercialPricing] = useState<CommercialPricing>(defaultCommercialPricing);
  const [draft, setDraft] = useState({ title: "", price: "", duration: 60 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/settings");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível carregar os serviços.");
      setServices(data.services || []);
      setCommercialPricing(data.commercialPricing || defaultCommercialPricing);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não foi possível carregar os serviços.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function save(event?: FormEvent) {
    event?.preventDefault();
    setSaving(true);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ services, commercialPricing }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível salvar o catálogo.");
      setServices(data.services || services);
      setCommercialPricing(data.commercialPricing || commercialPricing);
      setNotice("Catálogo salvo. As alterações já valem para novos agendamentos; reservas existentes foram preservadas.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não foi possível salvar o catálogo.");
    } finally {
      setSaving(false);
    }
  }

  function addService(event: FormEvent) {
    event.preventDefault();
    const title = draft.title.trim();
    const id = serviceIdFromTitle(title);
    const priceCents = Math.round(Number(draft.price) * 100);
    if (!title || title.length > 80 || !id) return setNotice("Informe um nome válido para o serviço (até 80 caracteres).");
    if (services.some(service => service.id === id)) return setNotice("Já existe um serviço com esse nome ou identificador, inclusive arquivado.");
    if (!Number.isInteger(priceCents) || priceCents < 0 || priceCents > 1000000) return setNotice("Informe um preço entre R$ 0,00 e R$ 10.000,00.");
    if (services.length >= 30) return setNotice("O catálogo permite até 30 serviços.");
    setServices(current => [...current, { id, title, priceCents, duration: draft.duration, active: true }]);
    setDraft({ title: "", price: "", duration: 60 });
    setNotice("Serviço adicionado ao rascunho. Clique em Salvar catálogo para publicá-lo no site.");
  }

  function toggleService(service: Service) {
    if (service.active && services.filter(item => item.active).length <= 1) return setNotice("Mantenha pelo menos um serviço ativo.");
    if (service.active && !window.confirm(`Arquivar “${service.title}”? Ele deixará de aceitar novas reservas, mas os agendamentos antigos e seus valores serão preservados.`)) return;
    setServices(current => current.map(item => item.id === service.id ? { ...item, active: !item.active } : item));
  }

  function updateService(id: string, patch: Partial<Service>) {
    setServices(current => current.map(item => item.id === id ? { ...item, ...patch } : item));
  }

  return <div className="admin-panel-page">
    <div className="page-toolbar"><div><h2>Serviços e valores</h2><p>Adicione serviços ou arquive os que não oferece mais. Arquivar tira da lista pública e de novos agendamentos; reservas antigas e seus preços ficam intactos.</p></div><span className="secure-pill"><ShieldCheck size={15} /> persistente</span></div>
    <form className="service-create-card" onSubmit={addService}>
      <div><b>Adicionar serviço</b><small>Preencha os detalhes e salve o catálogo para publicar.</small></div>
      <label>Nome<input value={draft.title} onChange={event => setDraft(current => ({ ...current, title: event.target.value }))} maxLength={80} placeholder="Ex.: Administração de medicamento" required /></label>
      <label>Preço (R$)<input type="number" min="0" max="10000" step="0.01" value={draft.price} onChange={event => setDraft(current => ({ ...current, price: event.target.value }))} placeholder="0,00" required /></label>
      <label>Duração<select value={draft.duration} onChange={event => setDraft(current => ({ ...current, duration: Number(event.target.value) }))}><option value={30}>30 min</option><option value={60}>60 min</option><option value={90}>90 min</option><option value={120}>120 min</option></select></label>
      <button className="outline-button" type="submit" disabled={loading || saving || services.length >= 30}><Plus size={15} /> Adicionar</button>
    </form>
    <section className="services-admin-card commercial-admin-card" aria-labelledby="commercial-pricing-title">
      <div className="commercial-admin-heading"><div><h3 id="commercial-pricing-title">Taxa e pacotes</h3><p>Edite os preços usados nas páginas e nos novos pedidos. A locomoção dos pacotes permanece inclusa e não muda com a taxa avulsa.</p></div></div>
      <div className="commercial-travel-row">
        <label>Locomoção por visita avulsa (R$)<input type="number" min="0" max="10000" step="0.01" value={(commercialPricing.travelFeeCents / 100).toFixed(2)} onChange={event => setCommercialPricing(current => ({ ...current, travelFeeCents: Math.round(Number(event.target.value || 0) * 100) }))} /></label>
        <p>Aplicada uma vez por visita avulsa, mesmo se combinar vários serviços. Nos pacotes, a locomoção de ida e volta está sempre inclusa.</p>
      </div>
      <div className="commercial-package-list">
        {Object.entries(packageNames).map(([id, title]) => <div className="commercial-package-admin" key={id}>
          <b>{title}</b>
          <div className="commercial-package-inputs">{commercialPricing.packagePricesCents[id].map((cents, index) => <label key={index}>{index + 1} {index === 0 ? "semana" : "semanas"}<input type="number" min="0" max="1000000" step="0.01" value={(cents / 100).toFixed(2)} onChange={event => setCommercialPricing(current => ({ ...current, packagePricesCents: { ...current.packagePricesCents, [id]: current.packagePricesCents[id].map((value, itemIndex) => itemIndex === index ? Math.round(Number(event.target.value || 0) * 100) : value) } }))} /></label>)}</div>
        </div>)}
      </div>
      <p className="commercial-admin-locked">Locomoção inclusa nos pacotes: regra fixa, protegida e sem taxa adicional. Banho simples não possui pacote.</p>
    </section>
    <form className="services-admin-card" onSubmit={save}>
      {loading ? <p className="empty-state">Carregando catálogo…</p> : services.map(service => <div className={`service-admin-row ${service.active ? "" : "is-archived"}`} key={service.id}>
        <span className="service-admin-mark"><Archive size={16} /></span>
        <div className="service-admin-name"><b>{service.title}</b><small>ID: {service.id} · {service.active ? "Ativo no site" : "Arquivado; não aceita novas reservas"}</small></div>
        <label>Preço (R$)<input type="number" min="0" max="10000" step="0.01" value={(service.priceCents / 100).toFixed(2)} onChange={event => updateService(service.id, { priceCents: Math.round(Number(event.target.value || 0) * 100) })} /></label>
        <label>Duração<select value={service.duration} onChange={event => updateService(service.id, { duration: Number(event.target.value) })}><option value={30}>30 min</option><option value={60}>60 min</option><option value={90}>90 min</option><option value={120}>120 min</option></select></label>
        <button className={service.active ? "danger-button service-archive-button" : "outline-button service-archive-button"} type="button" onClick={() => toggleService(service)} disabled={saving} aria-label={service.active ? `Arquivar ${service.title}` : `Reativar ${service.title}`}>{service.active ? <><Archive size={14} /> Arquivar</> : <><RotateCcw size={14} /> Reativar</>}</button>
      </div>)}
      <div className="service-save-row"><small>Até 30 serviços. A remoção é reversível. Os preços acima e a locomoção/pacotes são salvos juntos.</small><button className="admin-primary" type="submit" disabled={loading || saving}>{saving ? "Salvando…" : "Salvar serviços e preços"}</button></div>
    </form>
  </div>;
}
