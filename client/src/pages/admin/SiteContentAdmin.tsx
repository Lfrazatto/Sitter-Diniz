import { useEffect, useState } from "react";
import { FileText } from "lucide-react";
import { DEFAULT_SITE_CONTENT, MAX_FIELD_LENGTH, SITE_CONTENT_LABELS, type SiteContent, type SiteContentKey } from "@/lib/siteContent";

type Status = { kind: "ok" | "error"; text: string } | null;

/** Admin > Conteúdo do site: edita os textos públicos com fallback para o padrão em código. */
export default function SiteContentAdmin() {
  const [values, setValues] = useState<SiteContent>(DEFAULT_SITE_CONTENT);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/site-content")
      .then((response) => (response.ok ? response.json() : {}))
      .then((data: { content?: Partial<SiteContent> } | null) => {
        if (!active) return;
        setValues({ ...DEFAULT_SITE_CONTENT, ...(data?.content || {}) });
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const change = (key: SiteContentKey, value: string) => setValues((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setBusy(true); setStatus(null);
    try {
      const changed: Partial<SiteContent> = {};
      for (const key of Object.keys(values) as SiteContentKey[]) if (values[key] !== DEFAULT_SITE_CONTENT[key]) changed[key] = values[key];
      const response = await fetch("/api/site-content", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ content: changed }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível salvar os textos.");
      setStatus({ kind: "ok", text: "Textos salvos. Recarregue o site público para ver a mudança." });
    } catch (cause) {
      setStatus({ kind: "error", text: cause instanceof Error ? cause.message : "Não foi possível salvar os textos." });
    } finally { setBusy(false); }
  };

  const restore = async () => {
    if (!window.confirm("Restaurar todos os textos padrão? As alterações salvas serão apagadas.")) return;
    setBusy(true); setStatus(null);
    try {
      const response = await fetch("/api/site-content", { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível restaurar os textos.");
      setValues(DEFAULT_SITE_CONTENT);
      setStatus({ kind: "ok", text: "Textos restaurados ao padrão original." });
    } catch (cause) {
      setStatus({ kind: "error", text: cause instanceof Error ? cause.message : "Não foi possível restaurar os textos." });
    } finally { setBusy(false); }
  };

  return <div className="admin-panel-page">
    <div className="page-toolbar">
      <div><h2>Conteúdo do site</h2><p>Edite os textos das páginas públicas. Se a API falhar, o site mostra os textos padrão.</p></div>
      <FileText size={22} aria-hidden="true" />
    </div>
    {status && <p className={status.kind === "ok" ? "gateway-ok" : "login-error"} role="status">{status.text}</p>}
    <form onSubmit={(event) => { event.preventDefault(); void save(); }}>
      <div className="help-grid">
        {SITE_CONTENT_LABELS.map(([key, label]) => {
          const long = DEFAULT_SITE_CONTENT[key].length > 90;
          return <label key={key} className="panel site-content-field">
            <span>{label}</span>
            {long
              ? <textarea rows={4} maxLength={MAX_FIELD_LENGTH} value={values[key]} onChange={(event) => change(key, event.target.value)} />
              : <input type="text" maxLength={MAX_FIELD_LENGTH} value={values[key]} onChange={(event) => change(key, event.target.value)} />}
            <small>{values[key].length}/{MAX_FIELD_LENGTH}</small>
          </label>;
        })}
      </div>
      <div className="ds-hero-actions">
        <button className="admin-primary" type="submit" disabled={busy}>{busy ? "Salvando..." : "Salvar textos"}</button>
        <button className="outline-button" type="button" disabled={busy} onClick={() => void restore()}>Restaurar padrão</button>
      </div>
    </form>
  </div>;
}
