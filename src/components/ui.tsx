import type { ReactNode } from "react";

/** Shared primitives — quiet industrial surfaces, accent reserved for actions. */

export const inputCls =
  "w-full rounded-sm border border-pp-border-strong bg-pp-bg px-3 py-2 text-sm text-pp-text placeholder:text-pp-muted transition-colors focus:border-pp-amber focus:outline-none";

/** Primary CTA — brand green fill. */
export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-sm border border-pp-contrast bg-pp-contrast px-5 py-2.5 text-[13px] font-semibold tracking-[-0.01em] text-pp-contrast-fg transition-colors hover:brightness-95 disabled:opacity-50";

/** Secondary: quiet outline. */
export const btnSecondary =
  "inline-flex items-center justify-center gap-2 rounded-sm border border-pp-border-strong bg-transparent px-5 py-2.5 text-[13px] font-medium tracking-[-0.01em] text-pp-text transition-colors hover:border-pp-secondary hover:bg-pp-surface disabled:opacity-50";

/** Success / verified action. */
export const btnSuccess =
  "inline-flex items-center justify-center gap-2 rounded-sm border border-pp-pass bg-pp-pass px-5 py-2.5 text-[13px] font-semibold tracking-[-0.01em] text-white transition-colors hover:bg-pp-pass-hover hover:border-pp-pass-hover disabled:opacity-50";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`border border-pp-border bg-pp-surface p-5 ${className}`}>{children}</div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-4xl text-pp-text md:text-5xl">{title}</h1>
        {subtitle ? <p className="mt-3 max-w-xl text-sm leading-relaxed text-pp-secondary">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-pp-secondary">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-pp-muted">{hint}</span> : null}
    </label>
  );
}

/** Quiet status chips — hairline outline, no neon fills. */
const TONES = {
  slate: "border-pp-border text-pp-secondary bg-pp-surface",
  green: "border-pp-pass/35 text-pp-pass bg-pp-pass-bg/40",
  amber: "border-pp-warn/40 text-pp-warn bg-pp-warn-bg/50",
  red: "border-pp-danger/35 text-pp-danger bg-pp-danger-bg/40",
  blue: "border-pp-border-strong text-pp-text bg-pp-surface",
};

export function Badge({
  tone = "slate",
  children,
}: {
  tone?: keyof typeof TONES;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-sm border px-1.5 py-0.5 text-[11px] font-medium leading-none ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export function Stat({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  tone?: "amber";
}) {
  return (
    <div className="border-t border-pp-border pt-3">
      <p className="text-xs text-pp-muted">{label}</p>
      <p className={`pp-track mt-1 text-3xl ${tone === "amber" ? "text-pp-amber" : "text-pp-text"}`}>
        {value}
      </p>
      {sub ? <p className="mt-1 text-xs text-pp-muted">{sub}</p> : null}
    </div>
  );
}

export function Hash({ value, n = 10 }: { value: string; n?: number }) {
  return (
    <code className="pp-track text-xs text-pp-secondary" title={value}>
      {value.slice(0, n)}…
    </code>
  );
}

/** Label/value for P/N, S/N, life limits — hairline top, no nested cards. */
export function TrackingBlock({
  label,
  value,
  className = "",
}: {
  label?: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={`border-t border-pp-border pt-2.5 ${className}`}>
      {label ? <p className="text-xs text-pp-muted">{label}</p> : null}
      <p className="pp-track mt-1 text-lg font-medium text-pp-text">{value}</p>
    </div>
  );
}

/** Status callouts — left rule only, no tinted alert boxes. */
export const bannerPass =
  "border-l-2 border-l-pp-pass bg-pp-surface py-3 pl-4 pr-4 text-pp-secondary";
export const bannerWarn =
  "border-l-2 border-l-pp-warn bg-pp-surface py-3 pl-4 pr-4 text-pp-warn-fg";
export const bannerFail =
  "border-l-2 border-l-pp-danger bg-pp-surface py-3 pl-4 pr-4 text-pp-danger-fg";
export const bannerNeutral =
  "border-l-2 border-l-pp-border-strong bg-pp-surface py-3 pl-4 pr-4 text-pp-secondary";
