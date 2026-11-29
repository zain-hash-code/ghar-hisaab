import Link from "next/link";
import type { ReactNode } from "react";
import { AlertIcon, CheckIcon, ClockIcon } from "./icons";

export const inputCls =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-ink placeholder:text-muted transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 disabled:opacity-60";
export const btn =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 py-2 text-sm font-semibold text-ink shadow-xs transition-colors hover:bg-surface-2 disabled:opacity-50 cursor-pointer";
export const btnPrimary =
  "inline-flex items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition-all hover:brightness-110 disabled:opacity-50 cursor-pointer";
export const btnDanger =
  "inline-flex items-center justify-center gap-1.5 rounded-lg bg-critical px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition-all hover:brightness-110 disabled:opacity-50 cursor-pointer";
export const btnGhost = "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-ink-2 hover:bg-surface-2 hover:text-ink cursor-pointer";
export const linkCls = "font-medium text-accent-ink hover:underline";
export const th = "px-3.5 py-2.5 text-left text-[11px] font-bold uppercase tracking-wider text-muted bg-surface-2/50";
export const thR = th + " text-right";
export const td = "px-3.5 py-2.5 align-top";
export const tdR = "px-3.5 py-2.5 align-top text-right num whitespace-nowrap";
export const tableCls = "w-full border-collapse text-sm [&_tbody_tr]:border-t [&_tbody_tr]:border-line [&_tbody_tr:hover]:bg-surface-2/55";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-ink-2">{subtitle}</p> : null}
      </div>
      {actions ? <div className="no-print flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Card({
  title,
  actions,
  children,
  className = "",
  pad = true,
  testId,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  pad?: boolean;
  testId?: string;
}) {
  return (
    <section className={`card min-w-0 rounded-xl border border-line bg-surface shadow-xs ${className}`} data-testid={testId}>
      {title || actions ? (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="text-sm font-bold tracking-tight text-ink">{title}</h2>
          {actions ? <div className="no-print flex flex-wrap items-center gap-2">{actions}</div> : null}
        </header>
      ) : null}
      <div className={pad ? "p-4" : ""}>{children}</div>
    </section>
  );
}

export function Stat({
  label,
  value,
  sub,
  tone,
  accent,
  action,
  testId,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "good" | "warn" | "bad";
  accent?: "good" | "warn" | "bad" | "info";
  action?: ReactNode;
  testId?: string;
}) {
  const toneCls =
    tone === "bad"
      ? "text-critical-ink"
      : tone === "warn"
        ? "text-warning-ink"
        : tone === "good"
          ? "text-good-ink"
          : "text-ink";
  const borderAccent =
    accent === "good"
      ? "border-l-4 border-l-good"
      : accent === "warn"
        ? "border-l-4 border-l-warning"
        : accent === "bad"
          ? "border-l-4 border-l-critical"
          : accent === "info"
            ? "border-l-4 border-l-accent"
            : "";
  return (
    <div className={`card min-w-0 rounded-xl border border-line bg-surface p-4 shadow-xs ${borderAccent}`} data-testid={testId}>
      <div className="text-[11px] font-bold uppercase tracking-wider text-muted">{label}</div>
      <div className={`mt-1.5 text-2xl font-extrabold tracking-tight num ${toneCls}`} data-testid={testId ? `${testId}-value` : undefined}>
        {value}
      </div>
      {sub ? <div className="mt-1 text-xs text-ink-2">{sub}</div> : null}
      {action ? <div className="no-print mt-3 flex flex-wrap gap-1.5">{action}</div> : null}
    </div>
  );
}

export function Field({ label, hint, children, className = "" }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-1.5 block text-xs font-semibold text-ink-2">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

type Tone = "neutral" | "good" | "warn" | "bad" | "info";
export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  const cls = {
    neutral: "bg-surface-2 text-ink-2",
    good: "bg-good/15 text-good-ink",
    warn: "bg-warning/20 text-warning-ink",
    bad: "bg-critical/15 text-critical-ink",
    info: "bg-accent-soft/80 text-accent-ink",
  }[tone];
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{children}</span>;
}

export function StatusBadge({ status }: { status: string }) {
  if (status === "paid")
    return (
      <Badge tone="good">
        <CheckIcon size={12} /> Paid
      </Badge>
    );
  if (status === "partial")
    return (
      <Badge tone="warn">
        <ClockIcon size={12} /> Partial
      </Badge>
    );
  return <Badge tone="bad">Udhaar</Badge>;
}

export function StageStatusBadge({ status }: { status: string }) {
  if (status === "complete")
    return (
      <Badge tone="good">
        <CheckIcon size={12} /> Complete
      </Badge>
    );
  if (status === "in_progress") return <Badge tone="info">In progress</Badge>;
  return <Badge>Not started</Badge>;
}

export function HealthLabel({ health }: { health: string }) {
  if (health === "over")
    return (
      <Badge tone="bad">
        <AlertIcon size={12} /> Over budget
      </Badge>
    );
  if (health === "warn")
    return (
      <Badge tone="warn">
        <AlertIcon size={12} /> Near limit
      </Badge>
    );
  if (health === "ok")
    return (
      <Badge tone="good">
        <CheckIcon size={12} /> On budget
      </Badge>
    );
  return <Badge>No budget</Badge>;
}

export function Progress({ value, max, health, label }: { value: number; max: number; health?: string; label?: string }) {
  const p = max > 0 ? Math.min((value / max) * 100, 100) : value > 0 ? 100 : 0;
  const color = health === "over" ? "bg-critical" : health === "warn" ? "bg-warning" : health === "ok" ? "bg-good" : "bg-accent";
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={`h-full rounded-full transition-all duration-300 ${color}`} style={{ width: `${p}%` }} />
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-line bg-surface-2/35 px-4 py-10 text-center text-sm text-ink-2">{children}</div>;
}

export function LinkButton({ href, children, primary }: { href: string; children: ReactNode; primary?: boolean }) {
  return (
    <Link href={href} className={primary ? btnPrimary : btn}>
      {children}
    </Link>
  );
}

export function Select({ name, defaultValue, children, className = "", required, id }: { name: string; defaultValue?: string | number | null; children: ReactNode; className?: string; required?: boolean; id?: string }) {
  return (
    <select id={id} name={name} defaultValue={defaultValue ?? ""} className={`${inputCls} ${className}`} required={required}>
      {children}
    </select>
  );
}

export function Muted({ children }: { children: ReactNode }) {
  return <span className="text-muted">{children}</span>;
}
