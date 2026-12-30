"use client";

import { useCallback, useState, type FormEvent } from "react";
import Link from "next/link";
import { Badge, Card, btnPrimary, btnSecondary } from "@/components/ui";
import { Turnstile } from "@/components/Turnstile";
import { trackFunnel } from "@/lib/analytics";
import { CTA_TRACK_HISTORY, DISCLAIMER_STANDARD } from "@/lib/disclaimer";

type Result = {
  mode: string;
  certificateHash: string;
  extracted: Record<string, unknown>;
  redFlags: string[];
  safety?: { source: string; referenceId: string; description: string; url?: string | null }[];
  disclaimer: string;
  retained: { pdf: boolean; extract: boolean; email: boolean };
};

const FIELDS: [string, string][] = [
  ["trackingNumber", "Tracking no. (Block 3)"],
  ["organization", "Organization (Block 4)"],
  ["description", "Description (Block 7)"],
  ["partNumber", "Part number (Block 8)"],
  ["eligibility", "Eligibility (Block 9)"],
  ["quantity", "Quantity (Block 10)"],
  ["serial", "Serial / batch (Block 11)"],
  ["status", "Status / work (Block 12)"],
  ["remarks", "Remarks (Block 13)"],
  ["approvalNumber", "Approval no."],
  ["date", "Date"],
  ["hasSignature", "Signature present"],
];

const show = (v: unknown) =>
  v == null || v === "" ? "not found" : v === true ? "Yes" : v === false ? "No" : String(v);

const CONSENT =
  "I consent to SerialAV emailing this check result to the address above. The PDF is not stored; only this email is kept if I opt in.";

export default function PublicCheckClient({ enabled }: { enabled: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limitHit, setLimitHit] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const onToken = useCallback((t: string | null) => setToken(t), []);

  if (!enabled) {
    return (
      <Card className="space-y-4">
        <p className="text-pp-secondary">
          Free public checks are temporarily paused. Request access and we&apos;ll set up your
          organization.
        </p>
        <Link href="/request-access" className={btnPrimary}>
          Request access
        </Link>
      </Card>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLimitHit(false);
    setResult(null);
    if (!file) {
      setError("Choose an 8130-3 or Form 1 PDF");
      return;
    }
    if (email.trim() && !consent) {
      setError("Email requires explicit consent");
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (token) fd.append("turnstileToken", token);
      if (email.trim()) {
        fd.append("email", email.trim());
        fd.append("emailConsent", "true");
      }
      const r = await fetch("/api/public-check", { method: "POST", body: fd });
      const j = await r.json();
      if (!r.ok) {
        if (r.status === 429 || j.requestAccessUrl) setLimitHit(true);
        throw new Error(j.error ?? "Check failed");
      }
      setResult(j);
      trackFunnel("public_check_completed");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="space-y-5">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-1 border-2 border-dashed border-pp-border p-8 text-center transition hover:border-pp-secondary">
          <span className="font-medium text-pp-text">
            {file ? file.name : "Drop an 8130-3 or Form 1 PDF, or click to browse"}
          </span>
          <span className="text-xs text-pp-muted">One PDF, max 10 MB. Not retained after analysis.</span>
          <input
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              setResult(null);
              e.target.value = "";
            }}
          />
        </label>

        <div className="space-y-2">
          <label className="block text-sm text-pp-secondary" htmlFor="public-check-email">
            Email this report (optional)
          </label>
          <input
            id="public-check-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="w-full border border-pp-border bg-pp-surface px-3 py-2 text-sm text-pp-text outline-none focus:border-pp-amber"
          />
          {email.trim() ? (
            <label className="flex items-start gap-2 text-xs text-pp-muted">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5"
              />
              <span>{CONSENT}</span>
            </label>
          ) : null}
        </div>

        <Turnstile onToken={onToken} />

        <button type="submit" disabled={busy || !file} className={btnPrimary}>
          {busy ? "Running check…" : "Run free check"}
        </button>
      </form>

      {error && (
        <div className="space-y-3 border border-pp-danger bg-pp-danger-bg p-4 text-sm text-pp-danger-fg">
          <p>{error}</p>
          {limitHit && (
            <Link href="/request-access" className={btnSecondary}>
              Request access
            </Link>
          )}
        </div>
      )}

      {result && (
        <div className="space-y-4">
          <section
            className={`border-l-2 bg-pp-surface py-3 pl-4 pr-4 ${
              result.redFlags.length ? "border-l-pp-warn" : "border-l-pp-pass"
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-medium text-pp-text">
                {result.redFlags.length
                  ? `Review required: ${result.redFlags.length} finding${
                      result.redFlags.length > 1 ? "s" : ""
                    }`
                  : "No issues detected in the document"}
              </h2>
              <Badge tone={result.redFlags.length ? "amber" : "green"}>
                {result.mode}
              </Badge>
            </div>
            {result.redFlags.length > 0 && (
              <ul className="ml-5 mt-2 list-disc space-y-1 text-sm text-pp-secondary">
                {result.redFlags.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            )}
          </section>

          <Card className="p-0">
            <table className="w-full text-sm">
              <tbody>
                {FIELDS.map(([k, l]) => (
                  <tr key={k} className="border-b border-pp-border last:border-0">
                    <td className="w-44 p-3 text-pp-secondary">{l}</td>
                    <td
                      className={`p-3 ${
                        result.extracted[k] == null || result.extracted[k] === ""
                          ? "text-pp-danger-fg"
                          : "text-pp-text"
                      }`}
                    >
                      {show(result.extracted[k])}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <p className="break-all text-xs text-pp-muted">
            File SHA-256: <span className="pp-track">{result.certificateHash}</span>
          </p>
          <p className="text-xs text-pp-muted">{result.disclaimer || DISCLAIMER_STANDARD}</p>

          <Card className="space-y-3 border-pp-amber/40">
            <p className="text-sm text-pp-text">{CTA_TRACK_HISTORY}</p>
            <Link href="/request-access?source=public-check" className={btnPrimary}>
              Request access
            </Link>
          </Card>
        </div>
      )}
    </div>
  );
}
