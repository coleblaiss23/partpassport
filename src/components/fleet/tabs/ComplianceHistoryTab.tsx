import { Badge } from "@/components/ui";
import type { AdStatusRow } from "./ActiveADsTab";

export function ComplianceHistoryTab({ items }: { items: AdStatusRow[] }) {
  const history = items.filter(
    (i) => i.status === "COMPLIED" || i.status === "NOT_APPLICABLE",
  );

  if (history.length === 0) {
    return (
      <div className="border border-pp-border bg-pp-bg p-5">
        <p className="text-sm text-pp-secondary">No complied or N/A AD records yet.</p>
      </div>
    );
  }

  return (
    <div className="pp-table-shell overflow-x-auto">
      <table className="pp-table">
        <thead>
          <tr>
            <th>Reference</th>
            <th>Status</th>
            <th>Complied</th>
            <th>Sign-off</th>
          </tr>
        </thead>
        <tbody>
          {history.map((row) => (
            <tr key={row.id}>
              <td>
                <p className="pp-track font-medium text-pp-text">{row.safetyFlag.referenceId}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-pp-muted">
                  {row.safetyFlag.description}
                </p>
              </td>
              <td>
                <Badge tone={row.status === "COMPLIED" ? "green" : "slate"}>
                  {row.status.replace("_", " ")}
                </Badge>
              </td>
              <td className="pp-num">
                {row.compliedAt ? new Date(row.compliedAt).toLocaleDateString() : "—"}
              </td>
              <td className="text-pp-secondary">{row.signedOffByName ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
