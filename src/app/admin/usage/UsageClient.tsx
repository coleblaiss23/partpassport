"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Badge, Card, Field, btnPrimary, btnSecondary, inputCls } from "@/components/ui";
import { PageShell } from "@/components/PageShell";

type AdminUsageRow = {
  organizationId: string;
  name: string;
  plan: string;
  createdAt: string;
  lastActiveAt: string | null;
  activeDaysLast30: number;
  checks: number;
  uploads: number;
  apiCalls: number;
  partsRegistered: number;
  estimatedAiCostUsd: number;
  stalled: boolean;
};

type SortKey =
  | "name"
  | "plan"
  | "createdAt"
  | "lastActiveAt"
  | "activeDaysLast30"
  | "checks"
  | "uploads"
  | "apiCalls"
  | "partsRegistered"
  | "estimatedAiCostUsd"
  | "stalled";

function money(n: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 4,
  }).format(n);
}

function when(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-US", { timeZone: "UTC" });
  } catch {
    return "—";
  }
}

export default function UsageClient() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [token, setToken] = useState("");
  const [loginErr, setLoginErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<AdminUsageRow[]>([]);
  const [accuracy, setAccuracy] = useState<{ fieldName: string; correctionCount: number }[]>([]);
  const [sort, setSort] = useState<SortKey>("lastActiveAt");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const [loadErr, setLoadErr] = useState("");
  const [adminConfigured, setAdminConfigured] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const r = await fetch("/api/admin/session");
      const j = await r.json().catch(() => ({}));
      if (!cancelled) {
        setAuthed(r.ok);
        if (typeof j.configured === "boolean") setAdminConfigured(j.configured);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const load = useCallback(async () => {
    setLoadErr("");
    const [r, a] = await Promise.all([
      fetch(`/api/admin/usage?sort=${sort}&dir=${dir}`),
      fetch("/api/admin/corrections"),
    ]);
    if (!r.ok) {
      setLoadErr("Failed to load usage");
      if (r.status === 401) setAuthed(false);
      return;
    }
    const j = await r.json();
    setRows(j.rows ?? []);
    if (a.ok) {
      const aj = await a.json();
      setAccuracy(aj.fields ?? []);
    }
  }, [sort, dir]);

  useEffect(() => {
    if (!authed) return;
    let cancelled = false;
    (async () => {
      try {
        await load();
        if (!cancelled) setLoadErr("");
      } catch (e) {
        if (!cancelled) setLoadErr((e as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authed, load]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setLoginErr("");
    try {
      const r = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Login failed");
      setToken("");
      setAuthed(true);
    } catch (err) {
      setLoginErr((err as Error).message);
    }
    setBusy(false);
  }

  function toggleSort(key: SortKey) {
    if (sort === key) setDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSort(key);
      setDir(key === "name" || key === "plan" ? "asc" : "desc");
    }
  }

  function sortHeader(k: SortKey, label: string) {
    return (
      <button
        type="button"
        onClick={() => toggleSort(k)}
        className="inline-flex items-center gap-1 text-left text-xs text-pp-muted hover:text-pp-text"
      >
        {label}
        {sort === k ? <span className="text-pp-amber">{dir === "asc" ? "↑" : "↓"}</span> : null}
      </button>
    );
  }

  if (authed === null) {
    return (
      <PageShell eyebrow="Admin" title="Usage" subtitle="Loading…">
        <p className="text-sm text-pp-secondary">Checking session…</p>
      </PageShell>
    );
  }

  if (!authed) {
    return (
      <PageShell
        eyebrow="Admin"
        title="Usage"
        subtitle="Sign in with the platform admin token to see per-shop activity."
        width="form"
      >
        <Card>
          {!adminConfigured ? (
            <p className="text-sm text-pp-danger-fg">
              ADMIN_TOKEN (16+) and SESSION_SECRET (32+) must be set before admin login works.
            </p>
          ) : (
            <form onSubmit={login} className="space-y-4">
              <Field label="Admin token">
                <input
                  className={inputCls}
                  type="password"
                  autoComplete="current-password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  required
                />
              </Field>
              {loginErr ? <p className="text-sm text-pp-danger-fg">{loginErr}</p> : null}
              <button type="submit" className={btnPrimary} disabled={busy}>
                {busy ? "Signing in…" : "Sign in"}
              </button>
            </form>
          )}
          <p className="mt-4 text-xs text-pp-muted">
            <Link href="/admin" className="text-pp-amber hover:underline">
              Back to admin
            </Link>
          </p>
        </Card>
      </PageShell>
    );
  }

  return (
    <PageShell
      eyebrow="Admin"
      title="Usage"
      subtitle="Per-organization daily activity for pilots and paying shops. Counts and ids only."
      actions={
        <>
          <a
            href={`/api/admin/usage?format=csv&sort=${sort}&dir=${dir}`}
            className={btnSecondary}
          >
            Export CSV
          </a>
          <Link href="/admin" className={btnSecondary}>
            Admin home
          </Link>
          <button type="button" className={btnPrimary} onClick={() => void load()}>
            Refresh
          </button>
        </>
      }
    >
      {loadErr ? <p className="text-sm text-pp-danger-fg">{loadErr}</p> : null}

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[960px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-pp-border bg-pp-bg">
              <th className="px-4 py-3">{sortHeader("name", "Org")}</th>
              <th className="px-4 py-3">{sortHeader("plan", "Plan")}</th>
              <th className="px-4 py-3">{sortHeader("createdAt", "Created")}</th>
              <th className="px-4 py-3">{sortHeader("lastActiveAt", "Last active")}</th>
              <th className="px-4 py-3">{sortHeader("activeDaysLast30", "Active days")}</th>
              <th className="px-4 py-3">{sortHeader("checks", "Checks")}</th>
              <th className="px-4 py-3">{sortHeader("uploads", "Uploads")}</th>
              <th className="px-4 py-3">{sortHeader("apiCalls", "API")}</th>
              <th className="px-4 py-3">{sortHeader("estimatedAiCostUsd", "AI $")}</th>
              <th className="px-4 py-3">{sortHeader("stalled", "Status")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-pp-secondary">
                  No organizations yet.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.organizationId} className="border-b border-pp-border last:border-0">
                  <td className="px-4 py-3 font-medium text-pp-text">{r.name}</td>
                  <td className="px-4 py-3 text-pp-secondary">{r.plan}</td>
                  <td className="px-4 py-3 text-pp-secondary">{when(r.createdAt)}</td>
                  <td className="px-4 py-3 text-pp-secondary">{when(r.lastActiveAt)}</td>
                  <td className="px-4 py-3 text-pp-secondary">{r.activeDaysLast30}</td>
                  <td className="px-4 py-3 text-pp-secondary">{r.checks}</td>
                  <td className="px-4 py-3 text-pp-secondary">{r.uploads}</td>
                  <td className="px-4 py-3 text-pp-secondary">{r.apiCalls}</td>
                  <td className="px-4 py-3 text-pp-secondary">{money(r.estimatedAiCostUsd)}</td>
                  <td className="px-4 py-3">
                    {r.stalled ? <Badge tone="amber">Stalled</Badge> : <Badge tone="green">Active</Badge>}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>
      <p className="text-xs text-pp-muted">
        Stalled = created more than 3 days ago with no activity in the last 7 days. Totals are last 30 UTC days.
      </p>

      <Card className="space-y-3">
        <h2 className="font-medium text-pp-text">OCR accuracy (opt-in orgs, last 30 days)</h2>
        <p className="text-xs text-pp-muted">
          How often each field was corrected. Only organizations that turned on correction sharing are
          included. No document content.
        </p>
        {accuracy.length === 0 ? (
          <p className="text-sm text-pp-secondary">No corrections recorded yet.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-pp-border text-xs text-pp-muted">
                <th className="py-2 pr-4">Field</th>
                <th className="py-2">Corrections</th>
              </tr>
            </thead>
            <tbody>
              {accuracy.map((f) => (
                <tr key={f.fieldName} className="border-b border-pp-border last:border-0">
                  <td className="py-2 pr-4 pp-track text-pp-text">{f.fieldName}</td>
                  <td className="py-2 text-pp-secondary">{f.correctionCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </PageShell>
  );
}
