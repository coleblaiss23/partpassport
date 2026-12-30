import { Badge } from "@/components/ui";

export type InvoiceRow = {
  id: string;
  number: string;
  amountCents: number;
  currency: string;
  paymentStatus: "PENDING" | "PAID" | "CHECK_RECEIVED" | "VOID";
  createdAt: string;
  paidAt: string | null;
};

const TONE: Record<InvoiceRow["paymentStatus"], "amber" | "green" | "slate" | "red"> = {
  PENDING: "amber",
  PAID: "green",
  CHECK_RECEIVED: "green",
  VOID: "slate",
};

function money(cents: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(cents / 100);
}

export function InvoicesTab({ items }: { items: InvoiceRow[] }) {
  if (items.length === 0) {
    return (
      <div className="border border-pp-border bg-pp-bg p-5">
        <p className="text-sm text-pp-secondary">
          No invoices linked to this aircraft. Work-order invoices will appear here once created.
        </p>
      </div>
    );
  }

  return (
    <div className="pp-table-shell overflow-x-auto">
      <table className="pp-table">
        <thead>
          <tr>
            <th>Invoice</th>
            <th>Amount</th>
            <th>Status</th>
            <th>Date</th>
          </tr>
        </thead>
        <tbody>
          {items.map((row) => (
            <tr key={row.id}>
              <td className="pp-track font-medium text-pp-text">{row.number}</td>
              <td className="pp-num">{money(row.amountCents, row.currency)}</td>
              <td>
                <Badge tone={TONE[row.paymentStatus]}>
                  {row.paymentStatus.replace("_", " ")}
                </Badge>
              </td>
              <td className="pp-num">{new Date(row.createdAt).toLocaleDateString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
