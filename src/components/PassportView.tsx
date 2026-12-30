import type { ReactNode } from "react";
import type { VerifyResult } from "@/lib/verifyChain";
import { evaluateLifeLimits } from "@/lib/lifeLimits";
import {
  Badge,
  TrackingBlock,
  bannerFail,
  bannerPass,
  bannerWarn,
  btnPrimary,
} from "./ui";

const REASONS: Record<string, string> = {
  EVENT_DATA_TAMPERED: "An event's contents no longer match its signed hash.",
  HASH_CHAIN_BROKEN: "An event does not link to the one before it.",
  SEQUENCE_GAP: "An event is missing from the sequence.",
  INVALID_SIGNATURE: "An event's signature does not match the recording organization.",
  CHAIN_TOO_LONG: "This history is too long to verify online. Contact support.",
};

const EVENT_TONE: Record<string, "slate" | "green" | "amber" | "red" | "blue"> = {
  CREATED: "blue",
  INSPECTED: "slate",
  REPAIRED: "amber",
  OVERHAULED: "green",
  INSTALLED: "green",
  REMOVED: "slate",
  SCRAPPED: "red",
  SOLD: "blue",
  TRANSFERRED: "blue",
};

const notes = (d: string) => {
  try {
    const j = JSON.parse(d);
    return typeof j.notes === "string" ? j.notes : "";
  } catch {
    return "";
  }
};

function eventLabel(type: string) {
  return type.charAt(0) + type.slice(1).toLowerCase();
}

export default function PassportView({
  r,
  exportHref,
  actions,
  banner,
}: {
  r: VerifyResult;
  exportHref?: string;
  actions?: ReactNode;
  banner?: ReactNode;
}) {
  const broken = "brokenAtEventId" in r ? r.brokenAtEventId : null;
  const life = evaluateLifeLimits({
    isLifeLimited: r.isLifeLimited,
    totalTimeHours: r.totalTimeHours,
    totalCycles: r.totalCycles,
    lifeLimitHours: r.lifeLimitHours,
    lifeLimitCycles: r.lifeLimitCycles,
  });

  return (
    <div className="space-y-8">
      {banner}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="pp-track text-2xl font-semibold text-pp-text">
            {r.partNumber} / {r.serialNumber}
          </h1>
          {r.description && <p className="mt-1 text-sm text-pp-secondary">{r.description}</p>}
          <p className="mt-1 text-xs text-pp-muted">
            Current custodian: {r.custodian ?? "unknown"}
            {r.custodyStatus ? (
              <>
                {" · "}
                <span className="text-pp-text">{r.custodyStatus}</span>
              </>
            ) : null}
          </p>
          {r.birthCertificateHash ? (
            <p className="mt-1 break-all text-xs text-pp-muted">
              Birth certificate:{" "}
              <span className="pp-track text-pp-secondary">{r.birthCertificateHash.slice(0, 16)}…</span>
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {actions}
          {exportHref && (
            <a href={exportHref} className={btnPrimary}>
              Export audit package (PDF)
            </a>
          )}
        </div>
      </div>

      {r.isLifeLimited && (
        <section
          className={
            life.expired
              ? bannerFail
              : life.approaching
                ? bannerWarn
                : "border border-pp-border bg-pp-bg p-5"
          }
        >
          <p className="text-sm font-medium text-pp-text">Component genealogy / life limits</p>
          <div className="mt-1 grid gap-x-10 gap-y-1 sm:grid-cols-2 lg:grid-cols-4">
            <TrackingBlock
              label="Total time (h)"
              value={r.totalTimeHours != null ? String(r.totalTimeHours) : "—"}
            />
            <TrackingBlock
              label="Life limit (h)"
              value={r.lifeLimitHours != null ? String(r.lifeLimitHours) : "—"}
            />
            <TrackingBlock
              label="Total cycles"
              value={r.totalCycles != null ? String(r.totalCycles) : "—"}
            />
            <TrackingBlock
              label="Life limit (cycles)"
              value={r.lifeLimitCycles != null ? String(r.lifeLimitCycles) : "—"}
            />
          </div>
          {life.reasons.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-pp-secondary">
              {life.reasons.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
          )}
          {life.expired && (
            <p className="mt-2 text-sm font-medium text-pp-text">
              Installation blocked — component is past life limit.
            </p>
          )}
        </section>
      )}

      {r.valid ? (
        <div className={bannerPass}>
          <p className="font-medium text-pp-text">Chain of custody ledger intact</p>
          <p className="mt-1 text-sm">
            All {r.eventsCount} events link correctly and every signature matches its organization.
            Nothing has been altered since it was recorded.
          </p>
        </div>
      ) : (
        <div className={bannerFail}>
          <p className="font-medium text-pp-text">Chain of custody ledger failed verification</p>
          <p className="mt-1 text-sm">
            {"reason" in r ? (REASONS[r.reason] ?? r.reason) : ""} Do not rely on this history.
          </p>
        </div>
      )}
      {r.scrapped && (
        <div className={`${bannerFail} text-sm`}>
          This part was recorded as scrapped. Treat any new paperwork for it as suspect.
        </div>
      )}
      {r.safetyFlags.length > 0 && (
        <div className={bannerWarn}>
          <p className="font-medium text-pp-text">
            Automated FAA UPN / safety cross-reference ({r.safetyFlags.length})
          </p>
          <ul className="mt-1 space-y-1 text-sm">
            {r.safetyFlags.map((f) => (
              <li key={f.id}>
                <span className="pp-track">
                  {f.source} {f.referenceId}
                </span>
                : {f.description}
              </li>
            ))}
          </ul>
        </div>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-medium text-pp-text">Chain of custody ledger</h2>
          {r.truncated ? (
            <p className="text-xs text-pp-muted">
              Latest {r.events.length} of {r.eventsCount}
            </p>
          ) : (
            <p className="text-xs text-pp-muted">{r.eventsCount} events</p>
          )}
        </div>
        <ul className="pp-ledger">
          <li className="hidden items-center gap-4 bg-pp-surface px-4 py-2.5 text-xs text-pp-muted md:flex">
            <span className="w-6">#</span>
            <span className="w-[7.25rem]">Event</span>
            <span className="min-w-0 flex-1">Organization</span>
            <span className="w-24">Issuer</span>
            <span className="w-36 text-right">Time (UTC)</span>
          </li>
          {r.events.map((e) => (
            <li key={e.id} className={e.id === broken ? "bg-pp-danger-bg" : undefined}>
              <details open={e.id === broken} className="group">
                <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 text-sm">
                  <span className="pp-track w-6 shrink-0 text-pp-muted">{e.seq}</span>
                  <span className="w-[7.25rem] shrink-0">
                    <Badge tone={EVENT_TONE[e.eventType] ?? "slate"}>
                      {eventLabel(e.eventType)}
                    </Badge>
                  </span>
                  <span className="min-w-[10rem] flex-1 truncate font-medium text-pp-text">
                    {e.organization.name}
                  </span>
                  <span className="inline-flex w-24 shrink-0 items-center gap-1.5 text-xs">
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        e.organization.verified ? "bg-pp-pass" : "bg-pp-border-strong"
                      }`}
                      aria-hidden
                    />
                    <span className={e.organization.verified ? "text-pp-pass" : "text-pp-muted"}>
                      {e.organization.verified ? "Verified" : "Unverified"}
                    </span>
                  </span>
                  <span className="pp-track w-full text-xs text-pp-muted md:ml-auto md:w-36 md:text-right">
                    {e.timestamp.slice(0, 16).replace("T", " ")}
                  </span>
                </summary>
                <dl className="grid gap-3 border-t border-pp-border bg-pp-surface/60 px-4 py-4 text-xs sm:grid-cols-2 sm:px-5">
                  {e.id === broken && (
                    <div className="sm:col-span-2 text-pp-danger-fg">
                      This is the first event that fails verification.
                    </div>
                  )}
                  {notes(e.data) && (
                    <div className="sm:col-span-2">
                      <dt className="text-pp-muted">Notes</dt>
                      <dd className="mt-0.5 text-pp-text">{notes(e.data)}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-pp-muted">Event hash</dt>
                    <dd className="mt-0.5 break-all pp-track text-pp-secondary">{e.eventHash}</dd>
                  </div>
                  <div>
                    <dt className="text-pp-muted">Previous hash</dt>
                    <dd className="mt-0.5 break-all pp-track text-pp-secondary">
                      {e.prevEventHash ?? "none (first event)"}
                    </dd>
                  </div>
                  <div className={e.certificateHash ? undefined : "sm:col-span-2"}>
                    <dt className="text-pp-muted">Signature</dt>
                    <dd className="mt-0.5 break-all pp-track text-pp-secondary">{e.signature}</dd>
                  </div>
                  {e.certificateHash && (
                    <div>
                      <dt className="text-pp-muted">Attached certificate hash</dt>
                      <dd className="mt-0.5 break-all pp-track text-pp-secondary">
                        {e.certificateHash}
                      </dd>
                    </div>
                  )}
                </dl>
              </details>
            </li>
          ))}
        </ul>
      </section>
      <p className="text-xs text-pp-muted">
        SerialAV provides cryptographic record integrity and does not certify airworthiness.
        Safety-data matches cover only the FAA and other sources imported into SerialAV and are
        not exhaustive.
      </p>
    </div>
  );
}
