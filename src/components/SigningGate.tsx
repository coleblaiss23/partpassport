"use client";
import Link from "next/link";
import { useState } from "react";
import { useVault } from "./VaultProvider";
import { Card, Field, btnPrimary, inputCls } from "./ui";

/** Renders children only when the org is connected and its key is unlocked. */
export default function SigningGate({ children }: { children: React.ReactNode }) {
  const v = useVault();
  const [pass, setPass] = useState("");
  const [err, setErr] = useState("");

  if (!v.ready)
    return (
      <Card>
        <p className="text-sm text-pp-secondary">Loading…</p>
      </Card>
    );

  if (v.org && !v.org.signingKeyConfirmedAt) {
    return (
      <Card className="space-y-3">
        <h2 className="text-lg font-semibold text-pp-text">Finish signing setup</h2>
        <p className="text-sm text-pp-secondary">
          Generate your signing key in the browser before recording custody events. The private
          key never leaves this device.
        </p>
        <Link href="/dashboard/setup" className={btnPrimary}>
          Set up signing key
        </Link>
      </Card>
    );
  }

  if (!v.org || !v.hasVault)
    return (
      <Card className="space-y-3">
        <h2 className="text-lg font-semibold text-pp-text">Connect your organization</h2>
        <p className="text-sm text-pp-secondary">
          Connect once with your API key and private key. After that you won&apos;t need to paste
          them again.
        </p>
        <Link href="/connect" className={btnPrimary}>
          Connect organization
        </Link>
      </Card>
    );

  if (!v.unlocked)
    return (
      <Card>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setErr("");
            try {
              await v.unlock(pass);
              setPass("");
            } catch (x) {
              setErr((x as Error).message);
            }
          }}
        >
          <h2 className="text-lg font-semibold text-pp-text">Unlock signing key</h2>
          <Field label={`Passphrase for ${v.org.name}`}>
            <input
              type="password"
              className={inputCls}
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              autoFocus
              required
            />
          </Field>
          {err && <p className="text-sm text-pp-danger-fg">{err}</p>}
          <button className={btnPrimary}>Unlock</button>
          <p className="text-xs text-pp-muted">
            Lost passphrase? We cannot recover it. If you have no custody events yet, regenerate
            keys from{" "}
            <Link href="/dashboard/setup" className="text-pp-amber hover:underline">
              setup
            </Link>
            . Otherwise contact support.
          </p>
        </form>
      </Card>
    );

  return <>{children}</>;
}
