"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Card, Field, btnPrimary, inputCls } from "@/components/ui";

function LoginForm() {
  const params = useSearchParams();
  const errParam = params.get("error");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState(
    errParam === "expired"
      ? "That link expired or was already used. Request a new one."
      : errParam === "missing"
        ? "Missing sign-in token."
        : errParam === "config"
          ? "Server session is not configured."
          : ""
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const r = await fetch("/api/auth/magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErr(j.error ?? "Could not send link.");
        setBusy(false);
        return;
      }
      setMsg(
        j.message ??
          "If that email is on file, a sign-in link is on its way."
      );
      if (j.devLink) setMsg((m: string) => `${m} Dev link: ${j.devLink}`);
    } catch {
      setErr("Network error.");
    }
    setBusy(false);
  }

  return (
    <Card className="space-y-5">
      <div className="space-y-2">
        <p className="pp-track text-[11px] uppercase tracking-[0.32em] text-[#c4893a]">Account</p>
        <h1 className="font-display text-4xl text-[#f4f1ea]">Sign in</h1>
        <p className="text-sm leading-relaxed text-[#c8c2b8]">
          We email a one-time magic link (15 minutes). It restores your organization session
          only — it cannot unlock your signing key. Keep your passphrase and vault backup.
        </p>
      </div>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Work email on file">
          <input
            className={inputCls}
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoFocus
            disabled={busy}
          />
        </Field>
        {err && <p className="text-sm text-[#ffe4e6]">{err}</p>}
        {msg && <p className="text-sm text-[#d8f3e7]">{msg}</p>}
        <button type="submit" className={`${btnPrimary} w-full`} disabled={busy}>
          {busy ? "Sending…" : "Email magic link"}
        </button>
      </form>
      <p className="text-xs text-[#8d877e]">
        Have an API key?{" "}
        <Link href="/connect" className="text-[#c4893a] hover:underline">
          Connect with keys
        </Link>
      </p>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md items-center px-6 py-12 md:px-12">
      <Suspense fallback={<Card className="w-full p-6 text-sm text-[#c8c2b8]">Loading…</Card>}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
