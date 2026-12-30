import { Badge } from "@/components/ui";

export type AdStatusRow = {
  id: string;
  status: "OPEN" | "COMPLIED" | "NOT_APPLICABLE" | "OVERDUE";
  dueAt: string | null;
  compliedAt: string | null;
  signedOffByName: string | null;
  notes: string | null;
  safetyFlag: {
    referenceId: string;
    description: string;
    source: string;
    url: string | null;
  };
};

const TONE: Record<AdStatusRow["status"], "amber" | "green" | "slate" | "red"> = {
  OPEN: "amber",
  OVERDUE: "red",
  COMPLIED: "green",
  NOT_APPLICABLE: "slate",
};

export function ActiveADsTab({ items }: { items: AdStatusRow[] }) {
  const active = items.filter(
    (i) => i.status === "OPEN" || i.status === "OVERDUE" || i.status === "COMPLIED",
  );

  if (active.length === 0) {
    return (
      <div className="border border-pp-border bg-pp-bg p-5">
        <p className="text-sm text-pp-secondary">
          No AD statuses linked to this tail yet. Open and complied items will appear here.
        </p>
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
            <th>Due / complied</th>
            <th>Notes</th>
          </tr>
        </thead>
        <tbody>
          {active.map((row) => (
            <tr key={row.id}>
              <td>
                <p className="pp-track font-medium text-pp-text">{row.safetyFlag.referenceId}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-pp-muted">
                  {row.safetyFlag.description}
                </p>
              </td>
              <td>
                <Badge tone={TONE[row.status]}>{row.status.replace("_", " ")}</Badge>
              </td>
              <td className="pp-num">
                {row.status === "COMPLIED" && row.compliedAt
                  ? new Date(row.compliedAt).toLocaleDateString()
                  : row.dueAt
                    ? new Date(row.dueAt).toLocaleDateString()
                    : "—"}
              </td>
              <td className="text-pp-secondary">{row.notes ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
