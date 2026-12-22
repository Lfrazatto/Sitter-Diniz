import { useEffect, useState, type FormEvent } from "react";
import { Archive, Plus, RotateCcw, ShieldCheck } from "lucide-react";

type Service = { id: string; title: string; priceCents: number; duration: number; active: boolean };

const serviceIdFromTitle = (title: string) => title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);

export default function ServicesAdminPanel({ setNotice }: { setNotice: (notice: string) => void }) {
  const [services, setServices] = useState<Service[]>([]);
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
        body: JSON.stringify({ services }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível salvar o catálogo.");
      setServices(data.services || services);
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
    <form className="services-admin-card" onSubmit={save}>
      {loading ? <p className="empty-state">Carregando catálogo…</p> : services.map(service => <div className={`service-admin-row ${service.active ? "" : "is-archived"}`} key={service.id}>
        <span className="service-admin-mark"><Archive size={16} /></span>
        <div className="service-admin-name"><b>{service.title}</b><small>ID: {service.id} · {service.active ? "Ativo no site" : "Arquivado; não aceita novas reservas"}</small></div>
        <label>Preço (R$)<input type="number" min="0" max="10000" step="0.01" value={(service.priceCents / 100).toFixed(2)} onChange={event => updateService(service.id, { priceCents: Math.round(Number(event.target.value || 0) * 100) })} /></label>
        <label>Duração<select value={service.duration} onChange={event => updateService(service.id, { duration: Number(event.target.value) })}><option value={30}>30 min</option><option value={60}>60 min</option><option value={90}>90 min</option><option value={120}>120 min</option></select></label>
        <button className={service.active ? "danger-button service-archive-button" : "outline-button service-archive-button"} type="button" onClick={() => toggleService(service)} disabled={saving} aria-label={service.active ? `Arquivar ${service.title}` : `Reativar ${service.title}`}>{service.active ? <><Archive size={14} /> Arquivar</> : <><RotateCcw size={14} /> Reativar</>}</button>
      </div>)}
      <div className="service-save-row"><small>Até 30 serviços. A remoção é reversível: use Arquivar/Reativar e salve.</small><button className="admin-primary" type="submit" disabled={loading || saving}>{saving ? "Salvando…" : "Salvar catálogo"}</button></div>
    </form>
  </div>;
}
