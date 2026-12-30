import { Card } from "@/components/ui";
import { DEFAULT_LIMITS as L } from "@/lib/planLimits";
import { getSessionOrg } from "@/lib/sessionOrg";
import { PricingMatrix } from "@/components/PricingMatrix";
import { PricingFunnelBeacon } from "@/components/PricingFunnelBeacon";
import { selfServeEnabled } from "@/lib/selfServe";

export const metadata = { title: "Pricing | SerialAV" };

export default async function PricingPage() {
  const org = await getSessionOrg().catch(() => null);
  const selfServe = selfServeEnabled();

  const faq: [string, string][] = [
    [
      "What counts as a certificate check?",
      "One PDF analyzed. Limits reset on the first day of each month (UTC).",
    ],
    [
      "Do you store my PDFs?",
      "Certificate checks do not retain the PDF — only extracted fields, findings, filename, and SHA-256. Logbook / document uploads (Professional+) are stored, private to your organization, until you delete them or delete the organization.",
    ],
    [
      "Does this approve a part for installation?",
      "No. SerialAV checks whether records are consistent. Only authorized persons determine airworthiness.",
    ],
    [
      "How does billing work?",
      selfServe
        ? "Select a plan, review the payment summary, then continue to Stripe (or local mock in development). 14-day free trial. Card required. You won't be charged until the trial ends. Cancel anytime in Billing."
        : "Request pilot access for the plan you need. We provision your organization, then you manage billing in the app. Existing customers can upgrade anytime from Billing.",
    ],
  ];

  const whyWorthIt: {
    plan: string;
    price: string;
    headline: string;
    points: { label: string; detail: string }[];
  }[] = [
    {
      plan: "Starter",
      price: `$${L.STARTER.priceMonthly}/mo`,
      headline: "Pays for itself in a few saved inspector hours.",
      points: [
        {
          label: "Time back",
          detail:
            "Clear an 8130-3 in minutes instead of a scarce QA hour chasing missing blocks by email — often 4–8 hours/month returned on a small fleet.",
        },
        {
          label: "Error catch",
          detail:
            "Automated AD alerts and safety-flag lookups surface open directives before a tech walks a bad part to the line.",
        },
        {
          label: "Cost avoided",
          detail:
            "One grounded aircraft or rejected receiving lot can exceed a year of Starter. The plan is insurance for the paperwork that keeps tails flying.",
        },
      ],
    },
    {
      plan: "Professional",
      price: `$${L.PROFESSIONAL.priceMonthly}/mo`,
      headline: "Built for shops where volume makes manual review the bottleneck.",
      points: [
        {
          label: "Time back",
          detail:
            "Logbook / invoice OCR and full-text AD parsing replace spreadsheet hunts across an unlimited fleet — routinely a full FTE-week of admin each month at mid-size ops.",
        },
        {
          label: "Error catch",
          detail:
            "Compliance audit reports flag inconsistencies across certificates and work orders before an auditor or customer finds them.",
        },
        {
          label: "Cost avoided",
          detail:
            "Catching one expired life-limited assembly or AVL miss before install avoids tear-down, AOG delay, and write-offs that dwarf the monthly fee.",
        },
      ],
    },
    {
      plan: "Enterprise",
      price: `$${L.ENTERPRISE.priceMonthly}/mo`,
      headline: "Worth it when multi-shop chaos is the expensive problem.",
      points: [
        {
          label: "Time back",
          detail:
            "Multi-shop management, mechanic certificate tracking, and Stripe invoicing cut the handoff tax between quality, billing, and the floor.",
        },
        {
          label: "Error catch",
          detail:
            "API webhooks and shared custody records keep every location on the same serial history — fewer “which shop signed this?” gaps.",
        },
        {
          label: "Cost avoided",
          detail:
            "One missed cert expiry or invoice dispute across shops can wipe out months of margin. Enterprise is the control plane for that risk.",
        },
      ],
    },
  ];

  return (
    <main className="mx-auto max-w-6xl space-y-16 px-6 py-16 md:px-12">
      <PricingFunnelBeacon />
      <div className="max-w-2xl">
        <p className="text-sm font-semibold text-pp-amber">Plans</p>
        <h1 className="mt-4 text-5xl font-semibold tracking-[-0.04em] text-pp-text md:text-7xl">
          Pricing
        </h1>
        <p className="mt-5 text-base leading-relaxed text-pp-secondary">
          {selfServe
            ? `Fleet compliance, AD tracking, and shop invoicing for Part 135 operators, flight schools, and MRO shops — from $${L.STARTER.priceMonthly} to $${L.ENTERPRISE.priceMonthly}/month.`
            : `Pilot onboarding is sales-led. Pick a plan below and request access — from $${L.STARTER.priceMonthly} to $${L.ENTERPRISE.priceMonthly}/month.`}
        </p>
      </div>

      <PricingMatrix
        currentPlan={org?.plan ?? null}
        orgId={org?.id ?? null}
        mode="public"
        stripeReady
        selfServe={selfServe}
      />

      <section className="space-y-6">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-pp-amber">More info</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-pp-text md:text-4xl">
            Why each plan is worth the money
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-pp-secondary">
            The fee is small next to inspector hours, AOG delay, and a single bad install. Here is
            how the math usually works on the floor.
          </p>
        </div>
        <div className="grid overflow-hidden rounded-pp border border-pp-border-strong md:grid-cols-3">
          {whyWorthIt.map((tier, i) => (
            <div
              key={tier.plan}
              className={`flex flex-col gap-5 bg-pp-bg p-6 ${
                i > 0 ? "border-t border-pp-border-strong md:border-l md:border-t-0" : ""
              }`}
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-sans text-xl font-semibold tracking-[-0.03em] text-pp-text">
                    {tier.plan}
                  </h3>
                  <span className="shrink-0 text-xs font-medium text-pp-muted">{tier.price}</span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-pp-secondary">{tier.headline}</p>
              </div>
              <ul className="space-y-4">
                {tier.points.map((p) => (
                  <li key={p.label}>
                    <p className="text-sm font-medium text-pp-text">{p.label}</p>
                    <p className="mt-1.5 text-sm leading-relaxed text-pp-secondary">{p.detail}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <Card>
        <h2 className="text-sm font-semibold text-pp-text">Fair use</h2>
        <p className="mt-2 text-sm text-pp-secondary">
          Professional includes {L.PROFESSIONAL.checks.toLocaleString()} certificate checks per
          month and unlimited tails. Starter caps fleet size at {L.STARTER.aircraft} aircraft.
          Enterprise adds multi-shop, work orders, Stripe invoicing, and webhooks.
        </p>
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        {faq.map(([q, a]) => (
          <Card key={q}>
            <h3 className="text-sm font-medium text-pp-text">{q}</h3>
            <p className="mt-1 text-sm text-pp-secondary">{a}</p>
          </Card>
        ))}
      </div>
    </main>
  );
}
