import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionOrg } from "@/lib/sessionOrg";
import { getUsage } from "@/lib/usage";
import { PLAN_LIMITS, effectivePlan } from "@/lib/planLimits";
import { Badge, Card, Hash, PageHeader, Stat, btnPrimary, btnSecondary } from "@/components/ui";
import BillingButton from "@/components/BillingButton";
import { SafetyMonitorBanner } from "@/components/SafetyMonitorBanner";
import { LifeLimitedTracker } from "@/components/LifeLimitedTracker";
import { normPN } from "@/lib/normalize";
import {
  safeComplianceDueCount,
  safeLlpParts,
  safeQuarantineCount,
} from "@/lib/mroQueries";

export const dynamic = "force-dynamic";

const TONE: Record<string, "slate" | "green" | "amber" | "red" | "blue"> = {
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

function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const big = limit >= 10_000;
  const pct = Math.min(100, Math.round((used / limit) * 100));
  const color = pct >= 100 ? "bg-pp-danger" : pct >= 80 ? "bg-pp-amber" : "bg-pp-pass";
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="text-pp-secondary">{label}</span>
        <span className="text-pp-secondary">
          {used} / {big ? "fair use" : limit}
        </span>
      </div>
      {!big && (
        <div className="mt-1 h-2 overflow-hidden bg-pp-surface-2">
          <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
        </div>
      )}
      {!big && pct >= 100 && (
        <p className="mt-1 text-xs text-pp-danger-fg">Limit reached. Upgrade to continue.</p>
      )}
      {!big && pct >= 80 && pct < 100 && (
        <p className="mt-1 text-xs text-pp-amber">Approaching your monthly limit.</p>
      )}
    </div>
  );
}

const label = (t: string) => t.charAt(0) + t.slice(1).toLowerCase();

export default async function DashboardPage() {
  const org = await getSessionOrg();
  if (!org) redirect("/connect");

  const mine = { organizationId: org.id };
  const plan = effectivePlan(org);
  const limits = PLAN_LIMITS[plan];

  const [
    held,
    checks,
    usage,
    flagged,
    events,
    attention,
    llp,
    heldParts,
    safetyAll,
    expiring,
    quarantine,
    fleetCount,
    vendorCount,
  ] = await Promise.all([
      prisma.part.count({ where: { currentOrgId: org.id, scrapped: false } }),
      prisma.certificateCheck.count({ where: mine }),
      getUsage(org.id),
      prisma.certificateCheck.count({ where: { ...mine, NOT: { redFlags: "[]" } } }),
      prisma.partEvent.findMany({
        where: mine,
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { part: { select: { partNumber: true, serialNumber: true } } },
      }),
      prisma.certificateCheck.findMany({
        where: { ...mine, NOT: { redFlags: "[]" } },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      safeLlpParts(org.id),
      prisma.part.findMany({
        where: { currentOrgId: org.id, scrapped: false },
        select: { partNumber: true },
      }),
      prisma.safetyFlag.findMany({ orderBy: { issuedDate: "desc" }, take: 300 }),
      safeComplianceDueCount(org.id),
      safeQuarantineCount(org.id),
      prisma.aircraft.count({ where: { organizationId: org.id } }),
      prisma.approvedVendor.count({ where: { organizationId: org.id } }),
    ]);

  const onboarding = [
    {
      done: Boolean(org.signingKeyConfirmedAt),
      label: "Set up signing key",
      href: "/dashboard/setup",
    },
    {
      done: checks > 0,
      label: "Run first certificate check",
      href: "/dashboard/check",
    },
    {
      done: held > 0 || events.length > 0,
      label: "Register first part",
      href: "/dashboard/parts/new",
    },
    {
      done: vendorCount > 0,
      label: "Add approved vendors",
      href: "/dashboard/settings/avl",
    },
  ];
  const showOnboarding = onboarding.some((s) => !s.done);

  const heldNorm = new Set(heldParts.map((p) => normPN(p.partNumber)));
  const safetyAlerts = safetyAll
    .filter((f) => heldNorm.has(f.partNumberNorm))
    .slice(0, 8)
    .map((f) => ({
      id: f.id,
      source: f.source,
      referenceId: f.referenceId,
      description: f.description,
      partNumber: f.partNumber,
      issuedDate: f.issuedDate,
      url: f.url,
    }));

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <PageHeader
        title={org.name}
        subtitle="What needs attention — intake, parts, and fleet live in the header."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/dashboard/check" className={btnPrimary}>
              Intake
            </Link>
            <Link href="/dashboard/parts" className={btnSecondary}>
              Parts
            </Link>
            <Link href="/dashboard/fleet" className={btnSecondary}>
              Fleet
            </Link>
          </div>
        }
      />

      {showOnboarding && (
        <Card className="space-y-3">
          <h2 className="text-sm font-semibold text-pp-text">Getting started</h2>
          <ol className="space-y-2 text-sm">
            {onboarding.map((step, i) => (
              <li key={step.href} className="flex items-center justify-between gap-3">
                <span className={step.done ? "text-pp-muted line-through" : "text-pp-secondary"}>
                  {i + 1}. {step.label}
                </span>
                {!step.done ? (
                  <Link href={step.href} className="text-xs text-pp-amber hover:underline">
                    Start
                  </Link>
                ) : (
                  <span className="text-xs text-pp-pass">Done</span>
                )}
              </li>
            ))}
          </ol>
          <p className="text-xs text-pp-muted">
            Demo PDF for certificate checks:{" "}
            <code className="font-mono">test-data/cert-good.pdf</code>
          </p>
        </Card>
      )}

      <SafetyMonitorBanner alerts={safetyAlerts} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Link href="/dashboard/fleet" className="block">
          <Stat label="Aircraft in fleet" value={fleetCount} sub="Open Tail Number Hub" />
        </Link>
        <Stat label="Parts in your custody" value={held} />
        <Stat
          label="In quarantine"
          value={quarantine}
          sub="awaiting shelf assignment"
          tone={quarantine ? "amber" : undefined}
        />
        <Stat label="Certificates checked" value={checks} sub={`${usage.checks} this month`} />
        <Stat
          label="Need attention"
          value={flagged}
          sub={expiring ? `${expiring} compliance items due` : "checks with findings"}
          tone={flagged || expiring ? "amber" : undefined}
        />
      </div>

      <LifeLimitedTracker parts={llp} />

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="space-y-3 lg:col-span-2">
          <h2 className="font-medium text-pp-text">Recent activity</h2>
          {events.length === 0 ? (
            <div className="border border-pp-border bg-pp-bg p-5">
              <p className="text-sm text-pp-secondary">
                No events yet. Register a part to create your first signed record.
              </p>
            </div>
          ) : (
            <div className="pp-table-shell overflow-x-auto">
              <table className="pp-table">
                <thead>
                  <tr>
                    <th>Time (UTC)</th>
                    <th>Event</th>
                    <th>Part</th>
                    <th>Record</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((e) => (
                    <tr key={e.id}>
                      <td className="pp-num">
                        {e.createdAt.toISOString().slice(0, 16).replace("T", " ")}
                      </td>
                      <td>
                        <Badge tone={TONE[e.eventType] ?? "slate"}>{label(e.eventType)}</Badge>
                      </td>
                      <td>
                        <Link
                          className="pp-track font-medium text-pp-text hover:underline"
                          href={`/verify/${encodeURIComponent(e.part.partNumber)}/${encodeURIComponent(e.part.serialNumber)}`}
                        >
                          {e.part.partNumber} / {e.part.serialNumber}
                        </Link>
                      </td>
                      <td>
                        <Hash value={e.eventHash} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="space-y-4">
          <Card>
            <h2 className="mb-2 font-medium text-pp-text">Needs attention</h2>
            {attention.length === 0 ? (
              <p className="text-sm text-pp-secondary">No certificate findings to review.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {attention.map((c) => (
                  <li key={c.id}>
                    <Link href={`/report/${c.id}`} className="text-pp-text hover:underline">
                      {c.fileName}
                    </Link>
                    <span className="ml-2">
                      <Badge tone="amber">
                        {(JSON.parse(c.redFlags) as string[]).length} findings
                      </Badge>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <Link href="/dashboard/parts" className="text-pp-pass hover:underline">
                Parts hub
              </Link>
              <Link href="/dashboard/compliance" className="text-pp-pass hover:underline">
                Compliance
              </Link>
              <Link href="/dashboard/audit-share" className="text-pp-pass hover:underline">
                Share package
              </Link>
            </div>
          </Card>
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-medium text-pp-text">Plan and usage</h2>
              <Badge tone={plan === "STARTER" ? "slate" : "green"}>{limits.name}</Badge>
            </div>
            <Meter label="Certificate checks" used={usage.checks} limit={limits.checks} />
            <Meter
              label="Part registrations"
              used={usage.registrations}
              limit={limits.registrations}
            />
            <p className="text-xs text-pp-muted">Resets on the 1st of each month (UTC).</p>
            {plan === "STARTER" ? (
              <Link href="/billing" className={`${btnPrimary} w-full`}>
                Upgrade plan
              </Link>
            ) : (
              <BillingButton />
            )}
          </Card>
        </div>
      </div>
    </main>
  );
}
