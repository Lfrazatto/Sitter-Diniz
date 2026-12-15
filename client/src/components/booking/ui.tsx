import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Clock3, XCircle } from "lucide-react";

type FieldProps = {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  wide?: boolean;
  children: ReactNode;
};

export function Field({ label, htmlFor, error, hint, optional, wide, children }: FieldProps) {
  return (
    <div className={`bk-field ${wide ? "is-wide" : ""} ${error ? "has-error" : ""}`}>
      <label htmlFor={htmlFor}>{label}{optional && <small> (opcional)</small>}</label>
      {children}
      {hint && !error && <small className="bk-field-hint">{hint}</small>}
      {error && <span className="bk-field-error" id={`${htmlFor}-error`} role="alert">{error}</span>}
    </div>
  );
}

export function Notice({ children, tone = "info", live = "status" }: { children: ReactNode; tone?: "info" | "error" | "success"; live?: "status" | "alert" | "off" }) {
  return (
    <p className={`bk-notice ${tone}`} role={live === "off" ? undefined : live} aria-live={live === "alert" ? "assertive" : "polite"}>
      {children}
    </p>
  );
}

type StatusProps = {
  variant: "pending" | "refused" | "expired" | "error" | "review" | "success";
  title: string;
  message: string;
  children?: ReactNode;
};

const statusIcons = {
  pending: Clock3,
  refused: XCircle,
  expired: XCircle,
  error: AlertTriangle,
  review: AlertTriangle,
  success: CheckCircle2,
};

export function StatusPanel({ variant, title, message, children }: StatusProps) {
  const Icon = statusIcons[variant];
  return (
    <div className={`bk-status bk-status-${variant}`} role={variant === "error" || variant === "refused" ? "alert" : "status"}>
      <span className="bk-status-icon" aria-hidden="true"><Icon size={22} /></span>
      <div>
        <b>{title}</b>
        <p>{message}</p>
        {children}
      </div>
    </div>
  );
}

export function Spinner({ label = "Carregando" }: { label?: string }) {
  return <span className="bk-spinner" role="status" aria-label={label} />;
}
