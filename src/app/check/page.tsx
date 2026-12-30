import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { publicCheckEnabled } from "@/lib/publicCheck";
import PublicCheckClient from "./PublicCheckClient";

export const metadata: Metadata = {
  title: "Free 8130-3 / Form 1 certificate check | SerialAV",
  description:
    "Upload an FAA Form 8130-3 or EASA Form 1 PDF for an automated records review. Not an airworthiness determination. PDF is not retained.",
  openGraph: {
    title: "Free certificate check | SerialAV",
    description:
      "Run a free 8130-3 or Form 1 records check. Find missing blocks and imported safety-data matches — without creating an account.",
  },
};

export default function PublicCheckPage() {
  const enabled = publicCheckEnabled();

  return (
    <PageShell
      eyebrow="Public check"
      title="Free certificate check"
      subtitle="Upload an 8130-3 or Form 1. We extract the blocks, flag gaps in the document, and cross-check imported safety data. No account required."
      width="narrow"
    >
      <section className="space-y-3 border border-pp-border bg-pp-surface p-5 text-sm leading-relaxed text-pp-secondary">
        <h2 className="text-base font-medium text-pp-text">What is an 8130-3?</h2>
        <p>
          FAA Form 8130-3 (and EASA Form 1) is an Authorized Release Certificate used when a part
          or appliance is released after manufacture, repair, or overhaul. It documents identity,
          work performed, and approval references — it is paperwork that accompanies the part, not a
          substitute for an installation decision.
        </p>
        <p>
          <strong className="font-medium text-pp-text">This check does:</strong> read the PDF,
          surface missing or inconsistent blocks, and note matches in safety data SerialAV has
          imported.
        </p>
        <p>
          <strong className="font-medium text-pp-text">This check does not:</strong> decide whether
          a part is airworthy, approved for installation, or acceptable for your operation. A
          qualified, authorized person must make that call.
        </p>
      </section>

      <PublicCheckClient enabled={enabled} />
    </PageShell>
  );
}
