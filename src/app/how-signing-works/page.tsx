import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { Card, btnSecondary } from "@/components/ui";

export const metadata = { title: "How signing works | PartPassport" };

export default function HowSigningWorksPage() {
  return (
    <PageShell
      eyebrow="Trust"
      title="How the signature and hash chain work"
      subtitle="Plain language for quality managers. No cryptography degree required."
      width="narrow"
    >
      <Card className="space-y-4 text-sm leading-relaxed text-[#c8c2b8]">
        <p>
          Each custody event is signed in your browser with an Ed25519 private key that never leaves
          the device. We store only your public key.
        </p>
        <p>
          Events for a part form a hash chain: each record includes a hash of the previous one. If
          anyone alters history, the chain breaks and the public verify page shows it as invalid.
        </p>
        <p>
          PartPassport checks whether records are consistent. It does not determine airworthiness —
          only authorized persons do that.
        </p>
      </Card>
      <Link href="/sample-part" className={btnSecondary}>
        See a sample passport
      </Link>
    </PageShell>
  );
}
