import type { Metadata } from "next";
import Link from "next/link";
import { btnPrimary, btnSecondary } from "@/components/ui";

export const metadata: Metadata = {
  title: "About",
  description:
    "What SerialAV does for MROs, Part 135 operators, and repair stations — certificate intake, AVL, UPN checks, and signed custody.",
};

const STEPS = [
  {
    n: "1",
    title: "Clear the certificate on arrival",
    body: "Drop an 8130-3 or EASA Form 1. We pull part number, serial, status, and issuer so receiving does not burn another scarce inspector hour on the same email thread.",
  },
  {
    n: "2",
    title: "Fail unknown vendors",
    body: "Issuers are checked against your Approved Vendor List. A name that is not on the list does not get a soft warning — it fails before put-away.",
  },
  {
    n: "3",
    title: "Cross-check FAA UPN notices",
    body: "Part numbers are matched against Unapproved Parts Notices so a public hit shows up before the serial moves further into the hangar.",
  },
  {
    n: "4",
    title: "Keep a signed custody ledger",
    body: "Inspections, repairs, and transfers are signed by your organization and linked per serial. Auditors get a share package; a broken link is visible, not argued in a spreadsheet.",
  },
];

export default function AboutPage() {
  return (
    <main className="bg-pp-bg">
      <section className="border-b border-pp-border px-6 py-16 md:px-12 lg:px-16">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div>
            <p className="text-sm font-semibold text-pp-amber">About SerialAV</p>
            <h1 className="mt-4 text-5xl font-semibold tracking-[-0.04em] text-pp-text md:text-6xl">
              Built for people who clear parts for a living.
            </h1>
          </div>
          <p className="max-w-md text-base leading-relaxed text-pp-secondary lg:pb-2">
            Release-certificate control and signed custody for aircraft parts. We help MROs,
            Part 135 operators, and repair stations clear the PDF on arrival — before the part
            hits the shelf. We do not determine airworthiness.
          </p>
        </div>
      </section>

      <section className="border-b border-pp-border px-6 py-16 md:px-12 lg:px-16">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-3xl font-semibold tracking-[-0.03em] text-pp-text md:text-4xl">
            How a part moves through the shop
          </h2>
          <ol className="mt-12 space-y-0">
            {STEPS.map((s) => (
              <li
                key={s.n}
                className="grid gap-4 border-t border-pp-border py-8 md:grid-cols-[4rem_1fr_1.2fr] md:gap-10"
              >
                <span className="text-3xl font-semibold tracking-[-0.04em] text-pp-amber">
                  {s.n}
                </span>
                <h3 className="text-xl font-semibold tracking-[-0.02em] text-pp-text md:pt-1">
                  {s.title}
                </h3>
                <p className="text-sm leading-relaxed text-pp-secondary md:pt-1.5">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-b border-pp-border px-6 py-16 md:px-12 lg:px-16">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-3xl font-semibold tracking-[-0.03em] text-pp-text md:text-4xl">
            Who runs it day to day
          </h2>
          <div className="mt-12 space-y-10">
            <div className="max-w-2xl border-l-2 border-pp-amber pl-6">
              <h3 className="text-xl font-semibold text-pp-text">Part 135 & flight schools</h3>
              <p className="mt-2 text-sm leading-relaxed text-pp-secondary">
                Track tails, AD alerts, and part history without standing up another binder
                system — so the line stays moving when tech hours are scarce.
              </p>
            </div>
            <div className="max-w-2xl border-l-2 border-pp-border-strong pl-6 md:ml-16">
              <h3 className="text-xl font-semibold text-pp-text">MRO & repair stations</h3>
              <p className="mt-2 text-sm leading-relaxed text-pp-secondary">
                Receiving inspection, 14 CFR 43.9 drafts, life-limited blocking, and multi-shop
                ops on higher tiers — quality gets a ledger, not another shared drive.
              </p>
            </div>
            <div className="max-w-2xl border-l-2 border-pp-border-strong pl-6 md:ml-32">
              <h3 className="text-xl font-semibold text-pp-text">Distributors & traders</h3>
              <p className="mt-2 text-sm leading-relaxed text-pp-secondary">
                Put a public verify link on the quote so the buyer can open the custody ledger
                without another email thread.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="px-6 py-16 md:px-12 lg:px-16">
        <div className="mx-auto flex max-w-6xl flex-col gap-10 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl">
            <h2 className="text-3xl font-semibold tracking-[-0.03em] text-pp-text md:text-4xl">
              What we are not
            </h2>
            <p className="mt-4 text-base leading-relaxed text-pp-secondary">
              SerialAV checks whether records are consistent. Only authorized persons
              determine airworthiness. Certificate checks keep extracted fields and a hash — not
              the PDF. Logbook uploads on Professional and above stay private to your organization
              until you delete them.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/request-access" className={btnPrimary}>
              Request pilot access
            </Link>
            <Link href="/pricing" className={btnSecondary}>
              See pricing
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
