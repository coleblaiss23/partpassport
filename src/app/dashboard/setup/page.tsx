"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, Field, btnPrimary, btnSecondary, inputCls } from "@/components/ui";
import { useVault } from "@/components/VaultProvider";
import {
  generateBrowserKeypair,
  passphraseStrengthHint,
} from "@/lib/browserKeys";
import { encryptPrivateKey, type VaultBlob } from "@/lib/keyVault";

type Step = 1 | 2 | 3;

export default function SetupPage() {
  const router = useRouter();
  const vault = useVault();
  const [step, setStep] = useState<Step>(1);
  const [passphrase, setPassphrase] = useState("");
  const [pass2, setPass2] = useState("");
  const [privateKey, setPrivateKey] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [vaultBlob, setVaultBlob] = useState<VaultBlob | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);

  const strength = useMemo(() => passphraseStrengthHint(passphrase), [passphrase]);

  async function runGenerate() {
    setErr("");
    if (passphrase !== pass2) {
      setErr("Passphrases do not match.");
      return;
    }
    if (!strength.ok) {
      setErr(strength.hint);
      return;
    }
    setBusy(true);
    try {
      const pair = await generateBrowserKeypair();
      const r = await fetch("/api/organization/signing-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publicKey: pair.publicKey }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErr(j.error ?? "Could not register signing key.");
        setBusy(false);
        return;
      }
      setPrivateKey(pair.privateKey);
      setStep(3);
    } catch {
      setErr("Key generation failed in this browser. Try a current Chrome or Firefox.");
    }
    setBusy(false);
  }

  async function finishVault() {
    setErr("");
    setBusy(true);
    try {
      const kr = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Default" }),
      });
      const kj = await kr.json().catch(() => ({}));
      if (!kr.ok || !kj.apiKey) {
        setErr(kj.error ?? "Could not create API key.");
        setBusy(false);
        return;
      }
      const rawKey = String(kj.apiKey);
      setApiKey(rawKey);
      const blob = await encryptPrivateKey(privateKey, passphrase);
      setVaultBlob(blob);
      await vault.connect(rawKey, privateKey, passphrase);
    } catch (e) {
      setErr((e as Error).message || "Could not unlock vault.");
      setBusy(false);
      return;
    }
    setBusy(false);
  }

  function downloadBackup() {
    if (!vaultBlob) return;
    const data = JSON.stringify(vaultBlob, null, 2);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
    a.download = `partpassport-vault-backup.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function copyApiKey() {
    if (!apiKey) return;
    await navigator.clipboard.writeText(apiKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <main className="mx-auto max-w-md space-y-8 px-6 py-12 md:px-12">
      <div>
        <p className="pp-track text-[11px] uppercase tracking-[0.32em] text-[#c4893a]">
          Onboarding
        </p>
        <h1 className="mt-3 font-display text-4xl text-[#f4f1ea]">Set up signing</h1>
        <p className="mt-3 text-sm leading-relaxed text-[#c8c2b8]">
          Your Ed25519 signing key is generated in this browser only. We store the public key;
          we never see your private key or passphrase.
        </p>
      </div>

      <ol className="flex gap-2 text-[11px] uppercase tracking-[0.18em] text-[#8d877e]">
        {([1, 2, 3] as Step[]).map((s) => (
          <li
            key={s}
            className={`border px-2 py-1 ${step === s ? "border-[#c4893a] text-[#c4893a]" : "border-[#2c2c2c]"}`}
          >
            Step {s}
          </li>
        ))}
      </ol>

      {step === 1 && (
        <Card className="space-y-4">
          <h2 className="text-sm font-semibold text-white">1. Choose a passphrase</h2>
          <p className="text-xs text-[#8d877e]">
            Encrypts your private key on this device. We cannot recover it — if you lose it and
            have no backup, you cannot sign until keys are regenerated (only possible before any
            custody events exist).
          </p>
          <Field label="Passphrase (8+ characters)">
            <input
              type="password"
              className={inputCls}
              autoComplete="new-password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              autoFocus
            />
          </Field>
          <p className="text-xs text-[#8d877e]">{strength.hint}</p>
          <Field label="Confirm passphrase">
            <input
              type="password"
              className={inputCls}
              autoComplete="new-password"
              value={pass2}
              onChange={(e) => setPass2(e.target.value)}
            />
          </Field>
          {err && <p className="text-sm text-[#ffe4e6]">{err}</p>}
          <button
            type="button"
            className={btnPrimary}
            disabled={!strength.ok || passphrase !== pass2}
            onClick={() => {
              setErr("");
              setStep(2);
            }}
          >
            Continue
          </button>
        </Card>
      )}

      {step === 2 && (
        <Card className="space-y-4">
          <h2 className="text-sm font-semibold text-white">2. Generate signing key</h2>
          <p className="text-xs text-[#8d877e]">
            Creates an Ed25519 keypair locally and registers only the public key with PartPassport.
          </p>
          {err && <p className="text-sm text-[#ffe4e6]">{err}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnPrimary} disabled={busy} onClick={runGenerate}>
              {busy ? "Generating…" : "Generate keypair"}
            </button>
            <button type="button" className={btnSecondary} disabled={busy} onClick={() => setStep(1)}>
              Back
            </button>
          </div>
        </Card>
      )}

      {step === 3 && (
        <Card className="space-y-4">
          <h2 className="text-sm font-semibold text-white">3. API key &amp; backup</h2>
          {!apiKey ? (
            <>
              <p className="text-xs text-[#8d877e]">
                Create a default API key and unlock this browser so you can sign custody events.
              </p>
              {err && <p className="text-sm text-[#ffe4e6]">{err}</p>}
              <button type="button" className={btnPrimary} disabled={busy} onClick={finishVault}>
                {busy ? "Working…" : "Create API key & unlock"}
              </button>
            </>
          ) : (
            <>
              <Field label="API key (copy now — shown once)">
                <div className="flex gap-2">
                  <input className={`${inputCls} font-mono`} readOnly value={apiKey} />
                  <button type="button" className={btnSecondary} onClick={copyApiKey}>
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              </Field>
              <p className="text-xs text-[#8d877e]">
                Download an encrypted vault backup (same format stored in this browser). Keep it
                offline with your passphrase.
              </p>
              <button type="button" className={btnSecondary} onClick={downloadBackup} disabled={!vaultBlob}>
                Download encrypted backup
              </button>
              <button
                type="button"
                className={`${btnPrimary} w-full`}
                onClick={() => {
                  router.push("/dashboard");
                  router.refresh();
                }}
              >
                Go to dashboard
              </button>
            </>
          )}
        </Card>
      )}

      <LostPassphraseNote />
    </main>
  );
}

function LostPassphraseNote() {
  return (
    <p className="text-xs leading-relaxed text-[#8d877e]">
      <span className="text-[#c8c2b8]">Lost passphrase?</span> We cannot recover it. If you have
      not recorded any custody events yet, regenerate keys from this page. After events exist,
      contact support — key rotation with history is not available yet.{" "}
      <Link href="/connect" className="text-[#c4893a] hover:underline">
        Connect on another device
      </Link>
    </p>
  );
}
