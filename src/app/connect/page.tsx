"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useVault } from "@/components/VaultProvider";
import { Card, Field, btnPrimary, btnSecondary, inputCls } from "@/components/ui";
import { PageShell } from "@/components/PageShell";

export default function ConnectPage() {
  const v = useVault();
  const router = useRouter();
  const [f, setF] = useState({ apiKey: "", privateKey: "", passphrase: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      await v.connect(f.apiKey, f.privateKey, f.passphrase);
      router.push("/dashboard");
    } catch (x) {
      setErr((x as Error).message);
    }
    setBusy(false);
  }

  return (
    <PageShell
      eyebrow="Account"
      title="Connect your organization"
      subtitle="Do this once per device. You won't have to paste keys into every form."
      width="narrow"
    >
      {v.org && (
        <Card className="flex items-center justify-between gap-3">
          <p className="text-sm text-pp-secondary">
            Connected as <span className="font-medium text-pp-text">{v.org.name}</span>
          </p>
          <Link href="/dashboard" className={btnSecondary}>
            Go to dashboard
          </Link>
        </Card>
      )}
      <Card>
        <form onSubmit={submit} className="space-y-4">
          <Field
            label="API key"
            hint="Identifies your organization. Kept in a secure, HTTP-only session cookie."
          >
            <input
              className={`${inputCls} font-mono`}
              type="password"
              value={f.apiKey}
              onChange={set("apiKey")}
              required
            />
          </Field>
          <Field
            label="Private key"
            hint="Used only in this browser to sign records. It is never sent to our servers."
          >
            <textarea
              className={`${inputCls} font-mono`}
              rows={4}
              autoComplete="off"
              value={f.privateKey}
              onChange={set("privateKey")}
              required
            />
          </Field>
          <Field
            label="Passphrase"
            hint="Encrypts your private key on this device (8+ characters). We cannot recover it, so keep it safe."
          >
            <input
              className={inputCls}
              type="password"
              autoComplete="new-password"
              value={f.passphrase}
              onChange={set("passphrase")}
              required
            />
          </Field>
          {err && (
            <p className="border border-pp-danger bg-pp-danger-bg p-3 text-sm text-pp-danger-fg">{err}</p>
          )}
          <button className={btnPrimary} disabled={busy}>
            {busy ? "Connecting…" : "Connect organization"}
          </button>
        </form>
      </Card>
      <Card className="space-y-2">
        <h2 className="text-sm font-semibold text-pp-text">Lost passphrase?</h2>
        <p className="text-xs leading-relaxed text-pp-muted">
          We cannot recover your passphrase. If your organization has not recorded any custody
          events yet, regenerate keys from{" "}
          <Link href="/dashboard/setup" className="text-pp-amber hover:underline">
            /dashboard/setup
          </Link>
          . After events exist, contact support — key rotation with signed history is not available
          yet.
        </p>
      </Card>
      <p className="text-xs text-pp-muted">
        Testing locally? Run <code className="font-mono">npm run seed:demo</code> and read{" "}
        <code className="font-mono">demo-credentials.json</code> for demo keys.
      </p>
    </PageShell>
  );
}
