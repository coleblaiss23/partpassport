/** Landing preview styled like a cleared Form 8130-3 plate — not a debug console. */

const FIELDS: { label: string; value: string }[] = [
  { label: "Tracking number", value: "TRK-2026-9011" },
  { label: "Organization", value: "AeroPrecise Mfg, Wichita KS" },
  { label: "Part number", value: "APV-7742-101" },
  { label: "Serial number", value: "SN-2026-0491" },
  { label: "Status / work", value: "NEW" },
  { label: "Approval", value: "CRS XYZW 123V" },
];

export default function LandingCertPreview() {
  return (
    <div className="overflow-hidden rounded-pp bg-pp-surface text-pp-text ring-1 ring-pp-border-strong">
      <div className="flex items-start justify-between gap-4 border-b border-pp-border px-5 py-4">
        <div>
          <p className="text-[11px] font-medium text-pp-muted">Authorized release certificate</p>
          <p className="mt-1 text-lg font-semibold tracking-[-0.02em]">Form 8130-3</p>
        </div>
        <div className="text-right">
          <p className="text-[11px] text-pp-muted">Cleared for receiving</p>
          <p className="mt-1 text-sm font-semibold text-pp-pass">0 findings</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-2 border-b border-pp-border px-5 py-3 text-sm text-pp-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-pp-amber" aria-hidden />
          Vendor on AVL
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-pp-amber" aria-hidden />
          Life limits OK
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-pp-amber" aria-hidden />
          Custody chain intact
        </span>
      </div>

      <dl>
        {FIELDS.map((f, i) => (
          <div
            key={f.label}
            className={`grid grid-cols-[7.5rem_1fr] items-baseline gap-3 px-5 py-2.5 sm:grid-cols-[9rem_1fr] ${
              i < FIELDS.length - 1 ? "border-b border-pp-border" : ""
            }`}
          >
            <dt className="text-xs text-pp-muted">{f.label}</dt>
            <dd className="text-sm font-medium tracking-[-0.01em] text-pp-text">{f.value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-3 border-t border-pp-border">
        <div className="border-r border-pp-border px-4 py-3">
          <p className="text-[11px] text-pp-muted">AVL</p>
          <p className="mt-0.5 text-sm font-medium text-pp-text">On list</p>
        </div>
        <div className="border-r border-pp-border px-4 py-3">
          <p className="text-[11px] text-pp-muted">Life used</p>
          <p className="mt-0.5 text-sm font-medium text-pp-text">4,200 / 8,000 h</p>
        </div>
        <div className="px-4 py-3">
          <p className="text-[11px] text-pp-muted">UPN</p>
          <p className="mt-0.5 text-sm font-medium text-pp-text">No match</p>
        </div>
      </div>
    </div>
  );
}
