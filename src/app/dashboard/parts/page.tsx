import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionOrg } from "@/lib/sessionOrg";
import { PageShell } from "@/components/PageShell";
import { Card, btnPrimary, btnSecondary } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Parts | SerialAV" };

const ACTIONS = [
  {
    href: "/dashboard/parts/new",
    title: "Register part",
    body: "Open a new serial in quarantine with a signed custody event.",
    primary: true,
  },
  {
    href: "/dashboard/records",
    title: "Records",
    body: "Certificate checks and parts you can manage or delete.",
  },
  {
    href: "/dashboard/custody",
    title: "Custody",
    body: "Who holds each serial and quarantine vs serviceable status.",
  },
  {
    href: "/dashboard/events/new",
    title: "Log event",
    body: "Append a signed event to an existing part chain.",
  },
  {
    href: "/dashboard/audit-share",
    title: "Share package",
    body: "Mint a read-only auditor link for a check or passport.",
  },
  {
    href: "/dashboard/compliance",
    title: "Compliance",
    body: "Open items and due dates tied to your fleet and parts.",
  },
  {
    href: "/dashboard/import",
    title: "Import",
    body: "Bulk-load parts when you are standing up a ledger.",
  },
  {
    href: "/dashboard/uploads",
    title: "Logbook uploads",
    body: "Store supporting documents against the organization vault.",
  },
] as const;

export default async function PartsHubPage() {
  const org = await getSessionOrg();
  if (!org) redirect("/connect");

  return (
    <PageShell
      eyebrow="Parts"
      title="Part workflows"
      subtitle="One place for register, custody, events, and auditor packages. Search a PN/SN from the header when you already know the serial."
      width="wide"
      actions={
        <Link href="/dashboard/parts/new" className={btnPrimary}>
          Register part
        </Link>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ACTIONS.map((a) => (
          <Card key={a.href} className="flex flex-col gap-3">
            <div>
              <h2 className="text-lg text-pp-text">{a.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-pp-secondary">{a.body}</p>
            </div>
            <Link href={a.href} className={"primary" in a ? btnPrimary : btnSecondary}>
              Open
            </Link>
          </Card>
        ))}
      </div>
    </PageShell>
  );
}
