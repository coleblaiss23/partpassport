import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { bannerWarn, Card } from "@/components/ui";

export const metadata = { title: "Legal | SerialAV" };

const DOCS = [
  {
    href: "/terms",
    k: "01",
    t: "Terms of Service",
    d: "Acceptable use, billing, public registry, liability, and airworthiness limits.",
  },
  {
    href: "/privacy",
    k: "02",
    t: "Privacy Policy",
    d: "What we collect, AI processing, uploads, retention, and your choices.",
  },
];

export default function LegalHub() {
  return (
    <PageShell
      eyebrow="Legal"
      title="Policies"
      subtitle="Record integrity for release certificates and custody ledgers. Not an airworthiness determination."
      width="narrow"
    >
      <div className={bannerWarn}>
        <p className="text-xs font-medium text-pp-warn">Draft</p>
        <p className="mt-2 text-sm leading-relaxed">
          Terms and privacy are drafts pending counsel review. Have an attorney sign off before you
          charge customers. Company identity must match{" "}
          <span className="pp-track text-pp-text">NEXT_PUBLIC_COMPANY_NAME</span> and{" "}
          <span className="pp-track text-pp-text">NEXT_PUBLIC_CONTACT_EMAIL</span>.
        </p>
      </div>

      <div className="grid border border-pp-border sm:grid-cols-2">
        {DOCS.map((doc, i) => (
          <Link
            key={doc.href}
            href={doc.href}
            className={`block p-6 transition-colors hover:bg-pp-surface ${
              i > 0 ? "border-t border-pp-border sm:border-l sm:border-t-0" : ""
            }`}
          >
            <p className="text-xs text-pp-muted">{doc.k}</p>
            <h2 className="mt-3 text-2xl text-pp-text">{doc.t}</h2>
            <p className="mt-3 text-sm leading-relaxed text-pp-secondary">{doc.d}</p>
          </Link>
        ))}
      </div>

      <Card>
        <p className="text-xs text-pp-muted">Scope</p>
        <p className="mt-3 text-sm leading-relaxed text-pp-secondary">
          SerialAV checks record consistency and hosts signed event histories. It does not
          certify airworthiness, replace required inspections, or act as an FAA or EASA approval.
        </p>
      </Card>
    </PageShell>
  );
}
