import Link from "next/link";
import PartSearch from "@/components/PartSearch";
import SchematicField from "@/components/home/SchematicField";
import PipelineSection from "@/components/home/PipelineSection";
import { btnPrimary, btnSecondary } from "@/components/ui";

const FLOOR = [
  {
    k: "01",
    t: "Receiving inspection",
    d: "Run the PDF on arrival. Catch AVL failures and missing blocks before put-away — without burning a scarce inspector on another email thread.",
  },
  {
    k: "02",
    t: "Traders and distributors",
    d: "Put a public verify link on the quote so the buyer can open the custody ledger without another email thread.",
  },
  {
    k: "03",
    t: "Repair station quality",
    d: "Generate a 14 CFR 43.9 return-to-service draft from a verified certificate, and block installation of expired life-limited assemblies.",
  },
];

export default function HomeIndustrial() {
  return (
    <main className="bg-pp-bg">
      <section className="relative min-h-[100svh] overflow-hidden border-b border-pp-border">
        <div className="absolute inset-0">
          <SchematicField />
        </div>
        <div className="pp-hero-fade pointer-events-none absolute inset-0" />

        <div className="relative z-10 flex min-h-[100svh] flex-col justify-start px-6 pb-16 pt-28 md:px-12 md:pt-36 lg:max-w-3xl lg:justify-center lg:pt-0">
          <h1 className="max-w-3xl text-[clamp(2.8rem,6.5vw,5.8rem)] font-semibold leading-[0.95] tracking-[-0.045em] text-pp-text">
            Release certificate control before the part hits the <em>shelf.</em>
          </h1>
          <p className="mt-6 max-w-md text-base leading-relaxed text-pp-text/75 md:text-lg">
            Certificate checks and signed custody for every serial — AVL fail, UPN hit, ledger
            per serial — before the part hits the shelf.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/request-access" className={btnPrimary}>
              Request pilot access
            </Link>
            <Link href="/check" className={btnSecondary}>
              Free certificate check
            </Link>
          </div>
          <p className="mt-5 text-xs text-pp-muted">
            Not an airworthiness determination. For MROs and repair stations.
          </p>
        </div>
      </section>

      <PipelineSection />

      <section className="border-b border-pp-border">
        <div className="grid lg:grid-cols-[0.8fr_1.2fr]">
          <div className="border-b border-pp-border px-6 py-16 md:px-12 lg:border-b-0 lg:border-r lg:px-16">
            <p className="text-sm font-semibold text-pp-amber">Public registry</p>
            <h2 className="mt-4 text-4xl font-semibold leading-[0.95] tracking-[-0.03em] text-pp-text sm:text-5xl">
              Look up a serialized part.
            </h2>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-pp-secondary">
              The verify link is the record. Open a demo ledger, or run a part number and serial
              against the public chain.
            </p>
          </div>
          <div className="px-6 py-16 md:px-12 lg:px-16">
            <PartSearch />
            <p className="mt-8 text-sm text-pp-muted">
              <Link
                href="/sample-part"
                className="text-pp-text underline decoration-pp-border-strong underline-offset-4 hover:decoration-pp-amber"
              >
                Sample custody ledger
              </Link>
              <span className="px-3 text-pp-border-strong">/</span>
              <Link
                href="/sample-report"
                className="text-pp-text underline decoration-pp-border-strong underline-offset-4 hover:decoration-pp-amber"
              >
                Sample 8130-3 report
              </Link>
              <span className="px-3 text-pp-border-strong">/</span>
              <Link
                href="/sample-part?tamper=1"
                className="text-pp-text underline decoration-pp-border-strong underline-offset-4 hover:decoration-pp-amber"
              >
                Broken chain
              </Link>
            </p>
          </div>
        </div>
      </section>

      <section className="border-b border-pp-border">
        <div className="px-6 py-16 md:px-12 lg:px-16">
          <p className="text-sm font-medium text-pp-muted">Built for the hangar floor</p>
          <div className="mt-10 grid overflow-hidden rounded-pp border border-pp-border md:grid-cols-3">
            {FLOOR.map((item, i) => (
              <div
                key={item.k}
                className={`px-6 py-8 ${i > 0 ? "border-t border-pp-border md:border-l md:border-t-0" : ""}`}
              >
                <p className="text-sm font-semibold text-pp-amber">{item.k}</p>
                <h2 className="mt-4 text-2xl font-semibold tracking-[-0.03em] text-pp-text">{item.t}</h2>
                <p className="mt-4 text-sm leading-relaxed text-pp-secondary">{item.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden">
        <div className="metal-hairline" />
        <div className="flex min-h-[70vh] flex-col justify-between px-6 py-16 md:px-12 lg:px-16">
          <p className="text-sm font-semibold text-pp-amber">Access</p>
          <div className="max-w-4xl">
            <h2 className="text-[clamp(2.8rem,7vw,5.5rem)] font-semibold leading-[0.95] tracking-[-0.045em] text-pp-text">
              Plans from $299<span className="text-pp-muted">/mo.</span>
            </h2>
            <p className="mt-6 max-w-md text-base text-pp-secondary">
              14-day free trial. Card required. You won&apos;t be charged until the trial ends. Cancel
              anytime in Billing. The ledger does not certify airworthiness.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/request-access" className={btnPrimary}>
                Request access
              </Link>
              <Link href="/pricing" className={btnSecondary}>
                Pricing
              </Link>
              <Link href="/about" className={btnSecondary}>
                About
              </Link>
            </div>
          </div>
          <p className="pt-16 text-sm text-pp-muted">SerialAV · custody per serial</p>
        </div>
      </section>
    </main>
  );
}
