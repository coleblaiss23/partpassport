import { Badge } from "@/components/ui";

export type LlpRow = {
  id: string;
  name: string;
  category: string;
  limitBasis: "CALENDAR" | "HOURS" | "CYCLES";
  dueAt: string | null;
  currentHours: number | null;
  currentCycles: number | null;
  intervalHours: number | null;
  intervalDays: number | null;
  lastCompliedAt: string | null;
};

function overdue(row: LlpRow): boolean {
  if (row.dueAt && new Date(row.dueAt) < new Date()) return true;
  return false;
}

export function LifeLimitedTab({ items }: { items: LlpRow[] }) {
  if (items.length === 0) {
    return (
      <div className="border border-pp-border bg-pp-bg p-5">
        <p className="text-sm text-pp-secondary">
          No life-limited components tracked on this airframe yet. Add BRS repacks, hoses,
          magnetos, or hour-based overhauls from uploads or manually.
        </p>
      </div>
    );
  }

  return (
    <div className="pp-table-shell overflow-x-auto">
      <table className="pp-table">
        <thead>
          <tr>
            <th>Component</th>
            <th>Basis</th>
            <th>Due / remaining</th>
            <th>Last complied</th>
          </tr>
        </thead>
        <tbody>
          {items.map((row) => (
            <tr key={row.id}>
              <td>
                <p className="font-medium text-pp-text">{row.name}</p>
                <p className="mt-0.5 text-xs text-pp-muted">{row.category}</p>
              </td>
              <td>
                <Badge tone={overdue(row) ? "red" : "slate"}>{row.limitBasis}</Badge>
              </td>
              <td className="pp-num">
                {row.dueAt
                  ? new Date(row.dueAt).toLocaleDateString()
                  : row.intervalHours != null && row.currentHours != null
                    ? `${Math.max(0, row.intervalHours - row.currentHours).toFixed(1)} h rem`
                    : "—"}
              </td>
              <td className="pp-num">
                {row.lastCompliedAt ? new Date(row.lastCompliedAt).toLocaleDateString() : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
