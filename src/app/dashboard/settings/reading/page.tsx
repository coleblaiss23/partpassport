"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useVault } from "@/components/VaultProvider";
import { Card, PageHeader, btnPrimary, btnSecondary } from "@/components/ui";
import { PageShell } from "@/components/PageShell";

export default function ReadingSettingsPage() {
  const v = useVault();
  const [consent, setConsent] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!v.ready || !v.org) return;
    let cancelled = false;
    (async () => {
      const r = await fetch("/api/organization/settings");
      const j = await r.json().catch(() => ({}));
      if (!cancelled) {
        if (!r.ok) setErr(j.error ?? "Could not load settings");
        else setConsent(Boolean(j.ocrCorrectionConsent));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [v.ready, v.org]);

  async function save(next: boolean) {
    setBusy(true);
    setErr("");
    setSaved(false);
    try {
      const r = await fetch("/api/organization/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ocrCorrectionConsent: next }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Save failed");
      setConsent(Boolean(j.ocrCorrectionConsent));
      setSaved(true);
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }

  if (v.ready && !v.org) {
    return (
      <main className="mx-auto max-w-2xl space-y-6 px-4 py-8">
        <PageHeader title="Certificate reading" />
        <Card className="space-y-3">
          <p className="text-pp-secondary">Connect your organization to manage reading settings.</p>
          <Link href="/connect" className={btnPrimary}>
            Connect organization
          </Link>
        </Card>
      </main>
    );
  }

  return (
    <PageShell
      eyebrow="Settings"
      title="Certificate reading"
      subtitle="Control whether SerialAV may learn from your field corrections."
      actions={
        <Link href="/dashboard/settings/avl" className={btnSecondary}>
          Approved vendors
        </Link>
      }
    >
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl space-y-2">
            <h2 className="font-medium text-pp-text">
              Allow SerialAV to use my field corrections to improve certificate reading
            </h2>
            <p className="text-sm leading-relaxed text-pp-secondary">
              When this is on and you fix a field the reader got wrong, we keep only the field name,
              the original value, the corrected value, and the document type — plus a SHA-256 hash of
              the file. The document itself is never kept for this purpose. Default is off. Your
              correction still applies to your own record either way.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={consent === true}
            disabled={busy || consent === null}
            onClick={() => void save(!(consent === true))}
            className={`relative h-8 w-14 border border-pp-border-strong transition-colors ${
              consent ? "bg-pp-contrast" : "bg-pp-bg"
            }`}
          >
            <span
              className={`absolute top-0.5 h-6 w-6 bg-pp-surface transition-transform ${
                consent ? "left-7" : "left-0.5"
              }`}
            />
            <span className="sr-only">Toggle correction sharing</span>
          </button>
        </div>
        {err ? <p className="text-sm text-pp-danger-fg">{err}</p> : null}
        {saved ? <p className="text-sm text-pp-pass">Saved.</p> : null}
        <p className="text-xs text-pp-muted">
          See also the{" "}
          <Link href="/privacy" className="text-pp-amber hover:underline">
            Privacy
          </Link>{" "}
          and{" "}
          <Link href="/terms" className="text-pp-amber hover:underline">
            Terms
          </Link>{" "}
          drafts.
        </p>
      </Card>
    </PageShell>
  );
}
