import { evaluateLifeLimits, type LifeLimitFields } from "@/lib/lifeLimits";
import { Badge } from "@/components/ui";
import Link from "next/link";

export type LlpPartRow = LifeLimitFields & {
  id: string;
  partNumber: string;
  serialNumber: string;
  description: string | null;
  birthCertificateHash: string | null;
  custodyStatus: string;
};

export function LifeLimitedTracker({ parts }: { parts: LlpPartRow[] }) {
  if (parts.length === 0) {
    return (
      <section className="border border-pp-border bg-pp-bg p-5">
        <h2 className="font-medium text-pp-text">Life-limited parts</h2>
        <p className="mt-2 text-sm text-pp-secondary">
          No life-limited assemblies in custody. Mark parts as LLP when registering to track
          remaining hours, cycles, and digital birth certificate data.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <h2 className="font-medium text-pp-text">Life-limited part tracking</h2>
      <div className="pp-table-shell overflow-x-auto">
        <table className="pp-table">
          <thead>
            <tr>
              <th>Part</th>
              <th>Remaining</th>
              <th>Birth cert</th>
              <th>Shelf</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {parts.map((p) => {
              const s = evaluateLifeLimits(p);
              const rem =
                [
                  s.remainingHours != null ? `${s.remainingHours.toFixed(1)} h` : null,
                  s.remainingCycles != null ? `${s.remainingCycles} cyc` : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || "—";
              return (
                <tr key={p.id}>
                  <td>
                    <Link
                      className="pp-track font-medium text-pp-text hover:underline"
                      href={`/verify/${encodeURIComponent(p.partNumber)}/${encodeURIComponent(p.serialNumber)}`}
                    >
                      {p.partNumber} / {p.serialNumber}
                    </Link>
                    {p.description ? (
                      <p className="mt-0.5 text-xs text-pp-muted">{p.description}</p>
                    ) : null}
                  </td>
                  <td className="pp-num">{rem}</td>
                  <td>
                    {p.birthCertificateHash ? (
                      <code
                        className="pp-track text-xs text-pp-secondary"
                        title={p.birthCertificateHash}
                      >
                        {p.birthCertificateHash.slice(0, 10)}…
                      </code>
                    ) : (
                      <span className="text-xs text-pp-muted">Not linked</span>
                    )}
                  </td>
                  <td>
                    <Badge
                      tone={
                        p.custodyStatus === "SERVICEABLE"
                          ? "green"
                          : p.custodyStatus === "QUARANTINE"
                            ? "amber"
                            : "red"
                      }
                    >
                      {p.custodyStatus}
                    </Badge>
                  </td>
                  <td>
                    {s.expired ? (
                      <Badge tone="red">Expired</Badge>
                    ) : s.approaching ? (
                      <Badge tone="amber">Approaching</Badge>
                    ) : (
                      <Badge tone="green">OK</Badge>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
