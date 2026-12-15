import { useCallback, useEffect, useState } from "react";
import { Camera, Check, EyeOff, Loader2, Pencil, Plus, RefreshCw, Sparkles, Star, Trash2, X } from "lucide-react";

type Review = {
  id: string; name: string; petName: string; service: string; rating: number; message: string;
  photoUrl: string | null; createdAt: string; bookingCode: string | null; status: string;
  consentDisplay: boolean; consentContact: boolean; moderationNote: string | null; featured: boolean;
};
type Photo = { id: string; title: string; caption: string; imageUrl: string; alt: string; sortOrder: number };
type Payload = { reviews: Review[]; gallery: Photo[]; stats: Record<string, number>; storage: boolean; error?: string };

const filters = [
  { id: "", label: "Todas" },
  { id: "pending", label: "Pendentes" },
  { id: "approved", label: "Publicadas" },
  { id: "rejected", label: "Rejeitadas" },
  { id: "hidden", label: "Despublicadas" },
];
const statusText: Record<string, string> = { pending: "pendente", approved: "publicada", rejected: "rejeitada", hidden: "despublicada" };

export default function ReviewsAdmin() {
  const [data, setData] = useState<Payload | null>(null);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [working, setWorking] = useState("");
  const [gallery, setGallery] = useState({ title: "", caption: "", imageUrl: "", photo: "" });

  const load = useCallback(async (status = filter) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/reviews${status ? `?status=${status}` : ""}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível carregar as avaliações.");
      setData(payload);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível carregar as avaliações.");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { load(filter); }, [filter, load]);

  function editReview(review: Review) {
    const message = window.prompt("Editar o texto do depoimento (mantenha o sentido original):", review.message);
    if (message === null) return;
    const ratingText = window.prompt("Nota de 1 a 5 (deixe como está se não quiser mudar):", String(review.rating));
    if (ratingText === null) return;
    const rating = Number(ratingText);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) { setMessage("A nota precisa ser um número inteiro de 1 a 5."); return; }
    void act(review, "update", { message, rating });
  }

  async function act(review: Review, action: string, extra: Record<string, unknown> = {}) {
    if (action === "delete" && !window.confirm(`Excluir definitivamente o depoimento de ${review.name} (${review.petName})? Esta ação não pode ser desfeita.`)) return;
    const note = action === "reject" ? window.prompt("Motivo da rejeição (opcional, visível só no painel):", review.moderationNote || "") || "" : "";
    setWorking(review.id);
    setMessage("");
    try {
      const response = await fetch("/api/admin/reviews", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "review", action, id: review.id, note, ...extra }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível atualizar.");
      setMessage(action === "delete" ? "Depoimento excluído."
        : action === "feature" ? "Depoimento destacado no topo da página."
        : action === "unfeature" ? "Destaque removido."
        : action === "update" ? "Depoimento atualizado."
        : `Depoimento ${action === "approve" ? "aprovado e publicado" : action === "reject" ? "rejeitado" : action === "hide" ? "despublicado" : "devolvido para pendentes"}.`);
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível atualizar.");
    } finally {
      setWorking("");
    }
  }

  async function galleryAction(action: "create" | "delete" | "update", id?: string, extra: Record<string, unknown> = {}) {
    if (action === "delete" && !window.confirm("Remover esta foto da galeria?")) return;
    setWorking(id || "gallery");
    setMessage("");
    try {
      const response = await fetch("/api/admin/reviews", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "gallery", action, id, ...extra }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível atualizar a galeria.");
      if (action === "create") setGallery({ title: "", caption: "", imageUrl: "", photo: "" });
      setMessage(action === "create" ? "Foto adicionada à galeria." : action === "delete" ? "Foto removida." : "Foto atualizada.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível atualizar a galeria.");
    } finally {
      setWorking("");
    }
  }

  function pickGalleryPhoto(file: File | undefined) {
    if (!file) { setGallery((current) => ({ ...current, photo: "" })); return; }
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 2 * 1024 * 1024) { setMessage("Use JPG, PNG ou WebP com até 2 MB."); return; }
    const reader = new FileReader();
    reader.onload = () => setGallery((current) => ({ ...current, photo: String(reader.result) }));
    reader.readAsDataURL(file);
  }

  const reviews = data?.reviews || [];

  return <div className="admin-panel-page">
    <div className="page-toolbar">
      <div><h2>Avaliações e galeria</h2><p>Todo depoimento chega como pendente. Aprove para publicar em /avaliacoes; fotos da galeria também são adicionadas manualmente.</p></div>
      <button className="outline-button" type="button" onClick={() => load()} disabled={loading}>{loading ? <Loader2 size={14} className="bk-spin" /> : <RefreshCw size={14} />} Atualizar</button>
    </div>

    {data && !data.storage && <div className="secure-summary"><Camera size={18} /><span>O bucket R2 de fotos (binding MEDIA) ainda não está configurado. Depoimentos são aceitos sem foto; para ativar uploads, crie o bucket no Cloudflare e adicione o binding ao projeto.</span></div>}
    {message && <p className="inline-notice" role="status">{message}</p>}

    <div className="booking-filters" style={{ margin: "12px 0" }}>
      {filters.map((item) => <button key={item.id} type="button" className={`outline-button ${filter === item.id ? "is-active" : ""}`} onClick={() => setFilter(item.id)}>
        {item.label}{item.id && data?.stats ? ` (${data.stats[item.id] || 0})` : ""}
      </button>)}
    </div>

    {loading ? <p className="empty-state">Carregando avaliações...</p> : reviews.length === 0
      ? <p className="empty-state">Nenhuma avaliação {filter ? statusText[filter] : "registrada"} ainda.</p>
      : <div className="admin-bookings-list">
        {reviews.map((review) => <article className="admin-booking" key={review.id}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <span className="booking-code">{review.bookingCode || "sem código"} · {new Date(review.createdAt).toLocaleDateString("pt-BR")}{review.featured ? " · ★ destaque" : ""}</span>
            <h3>{review.petName} <span style={{ fontSize: 13, color: "#c98b2f" }}>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span></h3>
            <p>{review.name} · {review.service}</p>
            <p style={{ whiteSpace: "pre-line", color: "#4a3536" }}>{review.message}</p>
            <p>
              Publicação: {review.consentDisplay ? "autorizada" : "não autorizada"} · Contato: {review.consentContact ? "autorizado" : "não autorizado"}
              {review.moderationNote ? ` · Nota interna: ${review.moderationNote}` : ""}
            </p>
            {review.photoUrl && <a href={review.photoUrl} target="_blank" rel="noreferrer"><img src={review.photoUrl} alt={`Foto de ${review.petName}`} style={{ width: 120, height: 120, objectFit: "cover", borderRadius: 10 }} /></a>}
          </div>
          <div className="booking-side">
            <span className={`status ${review.status === "approved" ? "confirmed" : "pending"}`}>{statusText[review.status] || review.status}</span>
            <div className="booking-actions" style={{ flexWrap: "wrap", justifyContent: "flex-end" }}>
              {review.status !== "approved" && <button className="outline-button" type="button" disabled={working === review.id} onClick={() => act(review, "approve")}><Check size={14} /> Aprovar</button>}
              {review.status === "pending" && <button className="outline-button" type="button" disabled={working === review.id} onClick={() => act(review, "reject")}><X size={14} /> Rejeitar</button>}
              {review.status === "approved" && <button className="outline-button" type="button" disabled={working === review.id} onClick={() => act(review, "hide")}><EyeOff size={14} /> Despublicar</button>}
              {review.status !== "pending" && review.status !== "approved" && <button className="outline-button" type="button" disabled={working === review.id} onClick={() => act(review, "pending")}>Reabrir</button>}
              <button className="outline-button" type="button" disabled={working === review.id} onClick={() => editReview(review)}><Pencil size={14} /> Editar</button>
              <button className="outline-button" type="button" disabled={working === review.id} onClick={() => act(review, review.featured ? "unfeature" : "feature")}><Sparkles size={14} /> {review.featured ? "Remover destaque" : "Destacar"}</button>
              <button className="danger-button" type="button" disabled={working === review.id} onClick={() => act(review, "delete")}><Trash2 size={14} /> Excluir</button>
            </div>
          </div>
        </article>)}
      </div>}

    <div className="panel" style={{ marginTop: 24 }}>
      <div className="panel-head"><div><h3><Star size={17} /> Galeria de fotos</h3><p>Somente fotos autorizadas pela tutora. Use imagens reais dos pets atendidos.</p></div></div>
      <div className="pix-form" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <label>Título<input value={gallery.title} onChange={(event) => setGallery({ ...gallery, title: event.target.value })} placeholder="Ex.: Mel na visita da manhã" maxLength={80} /></label>
        <label>Descrição<input value={gallery.caption} onChange={(event) => setGallery({ ...gallery, caption: event.target.value })} placeholder="Opcional" maxLength={200} /></label>
        <label>URL da foto<input value={gallery.imageUrl} onChange={(event) => setGallery({ ...gallery, imageUrl: event.target.value })} placeholder="https://..." /></label>
        <label>Ou envie um arquivo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => pickGalleryPhoto(event.target.files?.[0])} /></label>
        <button className="admin-primary" type="button" disabled={working === "gallery" || (!gallery.photo && !gallery.imageUrl)} onClick={() => galleryAction("create", undefined, { title: gallery.title, caption: gallery.caption, imageUrl: gallery.imageUrl, photo: gallery.photo || null })}>
          {working === "gallery" ? <Loader2 size={14} className="bk-spin" /> : <Plus size={14} />} Adicionar foto
        </button>
      </div>
      {data?.gallery?.length ? <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 12, marginTop: 16 }}>
        {data.gallery.map((photo) => <figure key={photo.id} style={{ margin: 0, background: "#fff", border: "1px solid #eee4e1", borderRadius: 12, overflow: "hidden" }}>
          <img src={photo.imageUrl} alt={photo.alt} style={{ width: "100%", height: 120, objectFit: "cover" }} />
          <figcaption style={{ padding: 8, fontSize: 11 }}>
            <b>{photo.title || "Sem título"}</b>
            <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
              <button className="danger-button" type="button" onClick={() => galleryAction("delete", photo.id)}>Remover</button>
            </div>
          </figcaption>
        </figure>)}
      </div> : <p className="empty-state">Nenhuma foto na galeria ainda. A página /avaliacoes mostra o estado vazio até a primeira foto ser adicionada.</p>}
    </div>
  </div>;
}
