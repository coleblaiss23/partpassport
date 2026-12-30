"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Card, Field, btnPrimary, btnSecondary, inputCls } from "@/components/ui";
import { AdminTutorialsPanel } from "./AdminTutorialsPanel";

type Tab = "overview" | "tenants" | "funnel" | "discounts" | "inbox" | "sandbox" | "tutorials";

type Metrics = {
 activeOrganizations: number;
 certificatesScanned: number;
 checksThisMonth: number;
 estimatedMrrUsd: number;
 openLeads: number;
 paidTenants: number;
 lifetimeComps?: number;
 publicChecksThisMonth?: number;
 failedUploadsThisMonth?: number;
 checksWithFlagsThisMonth?: number;
 requestsThisMonth?: number;
 pricingAbandoned?: number;
 pricingViews?: number;
 checkoutStarts?: number;
};

type Health = {
 system: string;
 database: "ok" | "down";
 ocr: { mode: string; message: string; effective: string };
 billing: { stripeCheckout: boolean; devMock: boolean };
 flags: {
 disableRateLimit: boolean;
 aiModeOverride: string | null;
 billingDevMock: boolean | null;
 };
 uptimeSec: number;
 nodeEnv: string;
};

type Tenant = {
 id: string;
 name: string;
 plan: string;
 subStatus: string | null;
 active: boolean;
 verification: string;
 createdAt: string;
 lifetime?: boolean;
 usage: {
 checks: number;
 checksLimit: number;
 registrations: number;
 registrationsLimit: number;
 };
 totals: { checks: number; parts: number };
 mrrUsd: number;
};

type Discount = {
 id: string;
 code: string;
 percentOff: number;
 maxRedemptions: number | null;
 redemptionCount: number;
 active: boolean;
 expiresAt: string | null;
 notes: string | null;
 stripeCouponId: string | null;
};

type FunnelSummary = {
 days: number;
 counts: Record<string, number>;
 pricingViewed: number;
 checkoutStarted: number;
 pricingLeft: number;
 checkoutCanceled: number;
 abandonedPricingSessions: number;
 convertRate: number | null;
 recent: { id: string; event: string; path: string | null; props: string | null; createdAt: string }[];
};

type Lead = {
 id: string;
 name: string;
 email: string;
 company: string;
 role: string | null;
 volume: string | null;
 message: string | null;
 source: string | null;
 status: string;
 createdAt: string;
};

const TABS: { id: Tab; label: string }[] = [
 { id: "overview", label: "Overview" },
 { id: "tenants", label: "Tenants" },
 { id: "funnel", label: "Funnel" },
 { id: "discounts", label: "Discounts" },
 { id: "inbox", label: "Inbox" },
 { id: "tutorials", label: "Tutorials" },
 { id: "sandbox", label: "Sandbox" },
];

const USAGE_HREF = "/admin/usage";

function money(n: number) {
 return new Intl.NumberFormat("en-US", {
 style: "currency",
 currency: "USD",
 maximumFractionDigits: 0,
 }).format(n);
}

function StatusDot({ ok, label }: { ok: boolean; label: string }) {
 return (
 <div className="flex items-center gap-2 border border-pp-border bg-pp-bg px-3 py-2 text-xs">
 <span
 className={`h-2 w-2 ${ok ?"bg-pp-pass" :"bg-pp-danger"}`}
 aria-hidden
 />
 <span className="text-pp-secondary">{label}</span>
 <span className={`pp-track ml-auto ${ok ?"text-pp-pass" :"text-pp-danger-fg"}`}>
 {ok ? "OK" : "DOWN"}
 </span>
 </div>
 );
}

export default function AdminConsole() {
 const [authed, setAuthed] = useState<boolean | null>(null);
 const [token, setToken] = useState("");
 const [loginErr, setLoginErr] = useState("");
 const [busy, setBusy] = useState(false);
 const [tab, setTab] = useState<Tab>("overview");

 const [metrics, setMetrics] = useState<Metrics | null>(null);
 const [health, setHealth] = useState<Health | null>(null);
 const [tenants, setTenants] = useState<Tenant[]>([]);
 const [leads, setLeads] = useState<Lead[]>([]);
 const [webhookConfigured, setWebhookConfigured] = useState(false);
 const [fixtures, setFixtures] = useState<{ id: string; file: string }[]>([]);
 const [flags, setFlags] = useState<Health["flags"] | null>(null);
 const [sandboxOut, setSandboxOut] = useState("");
 const [selectedOrg, setSelectedOrg] = useState("");
 const [stripeEvent, setStripeEvent] = useState("checkout.session.completed");
 const [fixtureId, setFixtureId] = useState("sample-1");
 const [loadErr, setLoadErr] = useState("");
 const [adminConfigured, setAdminConfigured] = useState(true);
 const [funnel, setFunnel] = useState<FunnelSummary | null>(null);
 const [discounts, setDiscounts] = useState<Discount[]>([]);
 const [newCode, setNewCode] = useState("");
 const [newPercent, setNewPercent] = useState("20");
 const [newMaxUses, setNewMaxUses] = useState("");
 const [newNotes, setNewNotes] = useState("");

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

 async function logout() {
 await fetch("/api/admin/session", { method: "DELETE" });
 setAuthed(false);
 setMetrics(null);
 setTenants([]);
 setLeads([]);
 }

 const loadOverview = useCallback(async () => {
 const r = await fetch("/api/admin/overview");
 if (!r.ok) throw new Error("Failed to load overview");
 const j = await r.json();
 setMetrics(j.metrics);
 setHealth(j.health);
 setFlags(j.health.flags);
 }, []);

 const loadTenants = useCallback(async () => {
 const r = await fetch("/api/admin/orgs");
 if (!r.ok) throw new Error("Failed to load tenants");
 const j = await r.json();
 setTenants(j.tenants);
 if (!selectedOrg && j.tenants[0]) setSelectedOrg(j.tenants[0].id);
 }, [selectedOrg]);

 const loadInbox = useCallback(async () => {
 const r = await fetch("/api/admin/inbox");
 if (!r.ok) throw new Error("Failed to load inbox");
 const j = await r.json();
 setLeads(j.leads);
 setWebhookConfigured(j.webhookConfigured);
 }, []);

 const loadSandbox = useCallback(async () => {
 const r = await fetch("/api/admin/sandbox");
 if (!r.ok) throw new Error("Failed to load sandbox");
 const j = await r.json();
 setFixtures(j.fixtures);
 setFlags(j.flags);
 }, []);

 const loadFunnel = useCallback(async () => {
 const r = await fetch("/api/admin/funnel?days=30");
 if (!r.ok) throw new Error("Failed to load funnel");
 setFunnel(await r.json());
 }, []);

 const loadDiscounts = useCallback(async () => {
 const r = await fetch("/api/admin/discounts");
 if (!r.ok) throw new Error("Failed to load discounts");
 const j = await r.json();
 setDiscounts(j.codes ?? []);
 }, []);

 useEffect(() => {
 if (!authed) return;
 let cancelled = false;
 (async () => {
 try {
 if (tab === "overview") await loadOverview();
 if (tab === "tenants") await loadTenants();
 if (tab === "funnel") await loadFunnel();
 if (tab === "discounts") await loadDiscounts();
 if (tab === "inbox") await loadInbox();
 if (tab === "sandbox") {
 await Promise.all([loadSandbox(), loadTenants()]);
 }
 if (!cancelled) setLoadErr("");
 } catch (e) {
 if (!cancelled) setLoadErr((e as Error).message);
 }
 })();
 return () => {
 cancelled = true;
 };
 }, [authed, tab, loadOverview, loadTenants, loadInbox, loadSandbox, loadFunnel, loadDiscounts]);

 async function setPlan(id: string, plan: string) {
 const r = await fetch("/api/admin/orgs", {
 method: "PATCH",
 headers: { "content-type": "application/json" },
 body: JSON.stringify({ id, plan }),
 });
 const j = await r.json();
 if (!r.ok) {
 alert(j.error ?? "Update failed");
 return;
 }
 await loadTenants();
 if (tab === "overview") await loadOverview();
 }

 async function setLifetime(id: string, lifetime: boolean, plan?: string) {
 const r = await fetch("/api/admin/orgs", {
 method: "PATCH",
 headers: { "content-type": "application/json" },
 body: JSON.stringify({ id, lifetime, ...(plan ? { plan } : {}) }),
 });
 const j = await r.json();
 if (!r.ok) {
 alert(j.error ?? "Update failed");
 return;
 }
 await loadTenants();
 if (tab === "overview") await loadOverview();
 }

 async function createDiscount(e: React.FormEvent) {
 e.preventDefault();
 const r = await fetch("/api/admin/discounts", {
 method: "POST",
 headers: { "content-type": "application/json" },
 body: JSON.stringify({
 code: newCode,
 percentOff: Number(newPercent),
 maxRedemptions: newMaxUses ? Number(newMaxUses) : null,
 notes: newNotes || null,
 }),
 });
 const j = await r.json();
 if (!r.ok) {
 alert(j.error ?? "Could not create code");
 return;
 }
 setNewCode("");
 setNewPercent("20");
 setNewMaxUses("");
 setNewNotes("");
 await loadDiscounts();
 }

 async function toggleDiscount(id: string, active: boolean) {
 await fetch("/api/admin/discounts", {
 method: "PATCH",
 headers: { "content-type": "application/json" },
 body: JSON.stringify({ id, active }),
 });
 await loadDiscounts();
 }

 async function setLeadStatus(id: string, status: string) {
 await fetch("/api/admin/inbox", {
 method: "PATCH",
 headers: { "content-type": "application/json" },
 body: JSON.stringify({ id, status }),
 });
 await loadInbox();
 }

 async function sandboxAction(action: string, extra: Record<string, unknown> = {}) {
 setSandboxOut("Running…");
 const r = await fetch("/api/admin/sandbox", {
 method: "POST",
 headers: { "content-type": "application/json" },
 body: JSON.stringify({ action, ...extra }),
 });
 const j = await r.json();
 setSandboxOut(JSON.stringify(j, null, 2));
 if (action === "flags" || action === "flags-reset") {
 setFlags(j.flags);
 await loadOverview().catch(() => {});
 }
 }

 if (authed === null) {
 return (
 <main className="mx-auto max-w-md px-4 py-20">
 <p className="pp-track text-xs text-pp-muted">Checking admin session…</p>
 </main>
 );
 }

 if (!authed) {
 return (
 <main className="mx-auto max-w-md space-y-6 px-4 py-16">
 <div>
 <p className="text-xs text-pp-secondary">
 Super-admin
 </p>
 <h1 className="mt-2 text-2xl font-semibold text-pp-text">Owner command center</h1>
 <p className="mt-2 text-sm text-pp-secondary">
 Authenticate with <span className="pp-track text-pp-secondary">ADMIN_TOKEN</span> from
 your environment. Sessions are HTTP-only, same-site strict, CSRF-checked on writes, and
 expire in 8 hours.
 </p>
 </div>
 <Card className="border-pp-amber/40 bg-pp-warn-bg">
 <p className="text-sm font-semibold text-pp-warn-fg">Before go-live</p>
 <p className="mt-2 text-sm leading-relaxed text-pp-warn-fg">
 Set a strong <span className="pp-track">ADMIN_TOKEN</span> and{" "}
 <span className="pp-track">SESSION_SECRET</span> with{" "}
 <span className="pp-track">openssl rand -hex 32</span> in production env. Never commit
 them. Rotate the token if it leaks — existing admin cookies become invalid. Do not leave
 a placeholder password when you ship.
 </p>
 {!adminConfigured && (
 <p className="mt-3 text-sm font-medium text-pp-danger-fg">
 ADMIN_TOKEN / SESSION_SECRET are not configured yet — login is locked until they are.
 </p>
 )}
 </Card>
 <Card>
 <form onSubmit={login} className="space-y-4">
 <Field label="Admin token">
 <input
 type="password"
 className={`${inputCls} pp-track`}
 value={token}
 onChange={(e) => setToken(e.target.value)}
 autoComplete="off"
 required
 disabled={!adminConfigured}
 />
 </Field>
 {loginErr && (
 <p className="border border-pp-danger bg-pp-danger-bg p-3 text-sm text-pp-danger-fg">
 {loginErr}
 </p>
 )}
 <button className={btnPrimary} disabled={busy || !adminConfigured}>
 {busy ? "Verifying…" : "Unlock console"}
 </button>
 </form>
 </Card>
 </main>
 );
 }

 return (
 <main className="mx-auto max-w-6xl space-y-5 px-4 py-8">
 <div className="flex flex-wrap items-end justify-between gap-3">
 <div>
 <p className="text-xs text-pp-secondary">
 Super-admin / owner
 </p>
 <h1 className="mt-1 text-2xl font-semibold text-pp-text">Command center</h1>
 </div>
 <div className="flex flex-wrap gap-2">
 <a href={USAGE_HREF} className={btnSecondary}>
 Shop usage
 </a>
 <button type="button" className={btnSecondary} onClick={logout}>
 Sign out
 </button>
 </div>
 </div>

 <div className="flex flex-wrap gap-1 border border-pp-border bg-pp-surface p-1">
 {TABS.map((t) => (
 <button
 key={t.id}
 type="button"
 onClick={() => {
 setLoadErr("");
 setTab(t.id);
 }}
 className={`px-3 py-2 text-sm ${
 tab === t.id
 ?"bg-pp-surface-2 text-pp-text"
 :"text-pp-secondary hover:text-pp-text"
 }`}
 >
 {t.label}
 </button>
 ))}
 </div>

 {loadErr && (
 <p className="border border-pp-danger bg-pp-danger-bg p-3 text-sm text-pp-danger-fg">{loadErr}</p>
 )}

 {tab === "overview" && (
 <div className="space-y-4">
 <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
 <Card>
 <p className="text-xs text-pp-muted">Active MRO orgs</p>
 <p className="pp-track mt-1 text-2xl text-pp-text">
 {metrics?.activeOrganizations ?? "—"}
 </p>
 <p className="mt-1 text-xs text-pp-muted">
 {metrics?.lifetimeComps ?? 0} lifetime comps
 </p>
 </Card>
 <Card>
 <p className="text-xs text-pp-muted">Requests this month</p>
 <p className="pp-track mt-1 text-2xl text-pp-text">
 {metrics?.requestsThisMonth ?? "—"}
 </p>
 <p className="mt-1 text-xs text-pp-muted">
 {metrics?.checksThisMonth ?? 0} org checks · {metrics?.publicChecksThisMonth ?? 0}{" "}
 public
 </p>
 </Card>
 <Card>
 <p className="text-xs text-pp-muted">Estimated MRR</p>
 <p className="pp-track mt-1 text-2xl text-pp-text">
 {metrics ? money(metrics.estimatedMrrUsd) : "—"}
 </p>
 <p className="mt-1 text-xs text-pp-muted">
 {metrics?.paidTenants ?? 0} paid tenants
 </p>
 </Card>
 <Card>
 <p className="text-xs text-pp-muted">Open inbox items</p>
 <p className="pp-track mt-1 text-2xl text-pp-amber">
 {metrics?.openLeads ?? "—"}
 </p>
 </Card>
 </div>

 <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
 <Card>
 <p className="text-xs text-pp-muted">Certificates scanned (all time)</p>
 <p className="pp-track mt-1 text-xl text-pp-text">
 {metrics?.certificatesScanned ?? "—"}
 </p>
 </Card>
 <Card>
 <p className="text-xs text-pp-muted">Checks with flags (mo)</p>
 <p className="pp-track mt-1 text-xl text-pp-text">
 {metrics?.checksWithFlagsThisMonth ?? "—"}
 </p>
 </Card>
 <Card>
 <p className="text-xs text-pp-muted">Failed OCR uploads (mo)</p>
 <p className="pp-track mt-1 text-xl text-pp-danger-fg">
 {metrics?.failedUploadsThisMonth ?? "—"}
 </p>
 </Card>
 <Card>
 <p className="text-xs text-pp-muted">Pricing viewed → left (30d)</p>
 <p className="pp-track mt-1 text-xl text-pp-text">
 {metrics?.pricingViews ?? 0} → {metrics?.pricingAbandoned ?? 0}
 </p>
 <p className="mt-1 text-xs text-pp-muted">
 {metrics?.checkoutStarts ?? 0} checkout starts
 </p>
 </Card>
 </div>

 <div className="grid gap-3 md:grid-cols-3">
 <StatusDot ok={health?.system === "ok"} label="System health" />
 <StatusDot
 ok={Boolean(health && health.ocr.mode !== "off")}
 label={`OCR engine (${health?.ocr.effective ?? "—"})`}
 />
 <StatusDot ok={health?.database === "ok"} label="Database connection" />
 </div>

 {health && (
 <Card className="space-y-2 text-sm text-pp-secondary">
 <p>
 <span className="text-pp-secondary">OCR:</span> {health.ocr.message}
 </p>
 <p>
 <span className="text-pp-secondary">Billing:</span> Stripe checkout{" "}
 {health.billing.stripeCheckout ? "configured" : "not configured"}
 {" · "}
 Dev mock {health.billing.devMock ? "on" : "off"}
 </p>
 <p className="pp-track text-xs">
 uptime {health.uptimeSec}s · env {health.nodeEnv}
 </p>
 </Card>
 )}
 </div>
 )}

 {tab === "tenants" && (
 <Card className="overflow-x-auto p-0">
 <table className="w-full text-left text-sm">
 <thead className="border-b border-pp-border text-xs text-pp-muted">
 <tr>
 <th className="px-3 py-2 font-medium">Organization</th>
 <th className="px-3 py-2 font-medium">Plan</th>
 <th className="px-3 py-2 font-medium">Checks (mo)</th>
 <th className="px-3 py-2 font-medium">Regs (mo)</th>
 <th className="px-3 py-2 font-medium">MRR</th>
 <th className="px-3 py-2 font-medium">Actions</th>
 </tr>
 </thead>
 <tbody>
 {tenants.map((t) => (
 <tr key={t.id} className="border-t border-pp-border">
 <td className="px-3 py-2">
 <p className="font-medium text-pp-text">{t.name}</p>
 <p className="pp-track text-[10px] text-pp-muted">{t.id}</p>
 <div className="mt-1 flex flex-wrap gap-1">
 {!t.active && <Badge tone="red">Inactive</Badge>}
 <Badge tone={t.verification === "VERIFIED" ? "green" : "slate"}>
 {t.verification}
 </Badge>
 {t.lifetime && <Badge tone="amber">LIFETIME FREE</Badge>}
 {t.subStatus && !t.lifetime && <Badge tone="blue">{t.subStatus}</Badge>}
 </div>
 </td>
 <td className="px-3 py-2">
 <Badge
 tone={
 t.plan === "ENTERPRISE" ? "green" : t.plan === "PROFESSIONAL" ? "blue" : "slate"
 }
 >
 {t.plan}
 </Badge>
 </td>
 <td className="pp-track px-3 py-2 text-pp-secondary">
 {t.usage.checks}/{t.usage.checksLimit}
 </td>
 <td className="pp-track px-3 py-2 text-pp-secondary">
 {t.usage.registrations}/{t.usage.registrationsLimit >= 10000 ? "∞" : t.usage.registrationsLimit}
 </td>
 <td className="pp-track px-3 py-2 text-pp-secondary">{money(t.mrrUsd)}</td>
 <td className="px-3 py-2">
 <div className="flex flex-wrap gap-1">
 {(["STARTER", "PROFESSIONAL", "ENTERPRISE"] as const)
 .filter((p) => p !== t.plan)
 .map((p) => (
 <button
 key={p}
 type="button"
 className="border border-pp-border px-2 py-1 text-[11px] text-pp-secondary hover:border-pp-secondary"
 onClick={() => setPlan(t.id, p)}
 >
 → {p}
 </button>
 ))}
 {!t.lifetime ? (
 <button
 type="button"
 className="border border-pp-amber px-2 py-1 text-[11px] text-pp-amber hover:bg-pp-warn-bg"
 onClick={() => {
 if (confirm(`Grant lifelong free ${t.plan} to ${t.name}?`)) {
 setLifetime(t.id, true);
 }
 }}
 >
 Grant lifetime
 </button>
 ) : (
 <button
 type="button"
 className="border border-pp-border px-2 py-1 text-[11px] text-pp-secondary hover:border-pp-secondary"
 onClick={() => {
 if (confirm(`Revoke lifelong free for ${t.name}?`)) {
 setLifetime(t.id, false);
 }
 }}
 >
 Revoke lifetime
 </button>
 )}
 <button
 type="button"
 className="border border-pp-border px-2 py-1 text-[11px] text-pp-pass hover:border-pp-pass"
 onClick={() => navigator.clipboard.writeText(t.id)}
 title="Copy organization ID"
 >
 Copy ID
 </button>
 </div>
 </td>
 </tr>
 ))}
 {tenants.length === 0 && (
 <tr>
 <td colSpan={6} className="px-3 py-8 text-center text-pp-muted">
 No organizations registered.
 </td>
 </tr>
 )}
 </tbody>
 </table>
 </Card>
 )}

 {tab === "funnel" && (
 <div className="space-y-4">
 <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
 <Card>
 <p className="text-xs text-pp-muted">Pricing views (30d)</p>
 <p className="pp-track mt-1 text-2xl text-pp-text">{funnel?.pricingViewed ?? "—"}</p>
 </Card>
 <Card>
 <p className="text-xs text-pp-muted">Left without checkout</p>
 <p className="pp-track mt-1 text-2xl text-pp-amber">
 {funnel?.abandonedPricingSessions ?? "—"}
 </p>
 <p className="mt-1 text-xs text-pp-muted">
 Unique sessions that viewed pricing and never started checkout
 </p>
 </Card>
 <Card>
 <p className="text-xs text-pp-muted">Checkout started</p>
 <p className="pp-track mt-1 text-2xl text-pp-text">{funnel?.checkoutStarted ?? "—"}</p>
 </Card>
 <Card>
 <p className="text-xs text-pp-muted">Convert rate</p>
 <p className="pp-track mt-1 text-2xl text-pp-text">
 {funnel?.convertRate != null ? `${funnel.convertRate}%` : "—"}
 </p>
 </Card>
 </div>
 <Card className="overflow-x-auto p-0">
 <table className="w-full text-left text-sm">
 <thead className="border-b border-pp-border text-xs text-pp-muted">
 <tr>
 <th className="px-3 py-2 font-medium">When</th>
 <th className="px-3 py-2 font-medium">Event</th>
 <th className="px-3 py-2 font-medium">Path</th>
 <th className="px-3 py-2 font-medium">Props</th>
 </tr>
 </thead>
 <tbody>
 {(funnel?.recent ?? []).map((row) => (
 <tr key={row.id} className="border-t border-pp-border">
 <td className="pp-track px-3 py-2 text-xs text-pp-muted">
 {row.createdAt.slice(0, 19).replace("T", " ")}
 </td>
 <td className="px-3 py-2 text-pp-text">{row.event}</td>
 <td className="px-3 py-2 text-pp-secondary">{row.path ?? "—"}</td>
 <td className="pp-track px-3 py-2 text-xs text-pp-muted">{row.props ?? "—"}</td>
 </tr>
 ))}
 {(funnel?.recent ?? []).length === 0 && (
 <tr>
 <td colSpan={4} className="px-3 py-8 text-center text-pp-muted">
 No funnel hits yet. Open /pricing to generate views.
 </td>
 </tr>
 )}
 </tbody>
 </table>
 </Card>
 </div>
 )}

 {tab === "discounts" && (
 <div className="space-y-4">
 <Card>
 <h2 className="text-sm font-semibold text-pp-text">Create discount code</h2>
 <p className="mt-1 text-xs text-pp-muted">
 Percent-off codes apply at Stripe Checkout when billing is live. Create codes here,
 then share them with customers.
 </p>
 <form onSubmit={createDiscount} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
 <Field label="Code">
 <input
 className={inputCls}
 value={newCode}
 onChange={(e) => setNewCode(e.target.value)}
 placeholder="LAUNCH20"
 required
 />
 </Field>
 <Field label="Percent off">
 <input
 className={inputCls}
 type="number"
 min={1}
 max={100}
 value={newPercent}
 onChange={(e) => setNewPercent(e.target.value)}
 required
 />
 </Field>
 <Field label="Max uses (optional)">
 <input
 className={inputCls}
 type="number"
 min={1}
 value={newMaxUses}
 onChange={(e) => setNewMaxUses(e.target.value)}
 placeholder="Unlimited"
 />
 </Field>
 <Field label="Notes">
 <input
 className={inputCls}
 value={newNotes}
 onChange={(e) => setNewNotes(e.target.value)}
 placeholder="Pilot cohort"
 />
 </Field>
 <button type="submit" className={`${btnPrimary} sm:col-span-2 lg:col-span-4`}>
 Create code
 </button>
 </form>
 </Card>
 <Card className="overflow-x-auto p-0">
 <table className="w-full text-left text-sm">
 <thead className="border-b border-pp-border text-xs text-pp-muted">
 <tr>
 <th className="px-3 py-2 font-medium">Code</th>
 <th className="px-3 py-2 font-medium">Off</th>
 <th className="px-3 py-2 font-medium">Uses</th>
 <th className="px-3 py-2 font-medium">Status</th>
 <th className="px-3 py-2 font-medium">Actions</th>
 </tr>
 </thead>
 <tbody>
 {discounts.map((d) => (
 <tr key={d.id} className="border-t border-pp-border">
 <td className="px-3 py-2">
 <p className="font-medium text-pp-text">{d.code}</p>
 {d.notes && <p className="text-xs text-pp-muted">{d.notes}</p>}
 {!d.stripeCouponId && (
 <p className="text-[10px] text-pp-amber">No Stripe coupon yet (dev / mock ok)</p>
 )}
 </td>
 <td className="pp-track px-3 py-2 text-pp-secondary">{d.percentOff}%</td>
 <td className="pp-track px-3 py-2 text-pp-secondary">
 {d.redemptionCount}
 {d.maxRedemptions != null ? ` / ${d.maxRedemptions}` : ""}
 </td>
 <td className="px-3 py-2">
 <Badge tone={d.active ? "green" : "slate"}>{d.active ? "ACTIVE" : "OFF"}</Badge>
 </td>
 <td className="px-3 py-2">
 <button
 type="button"
 className="border border-pp-border px-2 py-1 text-[11px] text-pp-secondary hover:border-pp-secondary"
 onClick={() => toggleDiscount(d.id, !d.active)}
 >
 {d.active ? "Deactivate" : "Activate"}
 </button>
 </td>
 </tr>
 ))}
 {discounts.length === 0 && (
 <tr>
 <td colSpan={5} className="px-3 py-8 text-center text-pp-muted">
 No discount codes yet.
 </td>
 </tr>
 )}
 </tbody>
 </table>
 </Card>
 </div>
 )}

 {tab === "inbox" && (
 <div className="space-y-3">
 <p className="text-xs text-pp-muted">
 Lead / request-access submissions
 {webhookConfigured
 ? " · LEAD_WEBHOOK_URL is configured (alerts also fire externally)"
 : " · LEAD_WEBHOOK_URL not set"}
 </p>
 {leads.map((l) => (
 <Card key={l.id} className="space-y-2">
 <div className="flex flex-wrap items-start justify-between gap-2">
 <div>
 <p className="font-medium text-pp-text">
 {l.name}{" "}
 <span className="text-pp-muted">· {l.company}</span>
 </p>
 <p className="pp-track text-xs text-pp-secondary">
 {l.email}
 {l.role ? ` · ${l.role}` : ""}
 {l.volume ? ` · vol ${l.volume}` : ""}
 {l.source ? ` · src ${l.source}` : ""}
 </p>
 </div>
 <div className="flex items-center gap-2">
 <Badge
 tone={
 l.status === "NEW" || l.status === "OPEN"
 ? "amber"
 : l.status === "CLOSED"
 ? "slate"
 : "green"
 }
 >
 {l.status}
 </Badge>
 <span className="pp-track text-[10px] text-pp-muted">
 {l.createdAt.slice(0, 16).replace("T", " ")}
 </span>
 </div>
 </div>
 {l.message && (
 <p className="border border-pp-border bg-pp-bg p-2 text-sm text-pp-secondary">
 {l.message}
 </p>
 )}
 <div className="flex flex-wrap gap-1">
 {["NEW", "OPEN", "IN_PROGRESS", "CLOSED"].map((s) => (
 <button
 key={s}
 type="button"
 disabled={l.status === s}
 className="border border-pp-border px-2 py-1 text-[11px] text-pp-secondary hover:border-pp-secondary disabled:opacity-40"
 onClick={() => setLeadStatus(l.id, s)}
 >
 {s}
 </button>
 ))}
 </div>
 </Card>
 ))}
 {leads.length === 0 && (
 <Card>
 <p className="text-sm text-pp-muted">No leads or form submissions yet.</p>
 </Card>
 )}
 </div>
 )}

 {tab === "sandbox" && (
 <div className="grid gap-4 lg:grid-cols-2">
 <Card className="space-y-3">
 <h2 className="text-sm font-semibold text-pp-text">OCR fixture runner</h2>
 <p className="text-xs text-pp-muted">
 Runs the Deterministic OCR Pipeline against checked-in 8130-3 samples.
 </p>
 <Field label="Fixture">
 <select
 className={inputCls}
 value={fixtureId}
 onChange={(e) => setFixtureId(e.target.value)}
 >
 {fixtures.map((f) => (
 <option key={f.id} value={f.id}>
 {f.id} — {f.file}
 </option>
 ))}
 </select>
 </Field>
 <button
 type="button"
 className={btnPrimary}
 onClick={() => sandboxAction("ocr-fixture", { fixtureId })}
 >
 Run OCR fixture
 </button>
 </Card>

 <Card className="space-y-3">
 <h2 className="text-sm font-semibold text-pp-text">Stripe webhook simulator</h2>
 <p className="text-xs text-pp-muted">
 Applies the same interpretStripeEvent patches without a live signature.
 </p>
 <Field label="Organization">
 <select
 className={inputCls}
 value={selectedOrg}
 onChange={(e) => setSelectedOrg(e.target.value)}
 >
 {tenants.map((t) => (
 <option key={t.id} value={t.id}>
 {t.name} ({t.plan})
 </option>
 ))}
 </select>
 </Field>
 <Field label="Event type">
 <select
 className={inputCls}
 value={stripeEvent}
 onChange={(e) => setStripeEvent(e.target.value)}
 >
 <option value="checkout.session.completed">checkout.session.completed</option>
 <option value="customer.subscription.updated">
 customer.subscription.updated
 </option>
 <option value="customer.subscription.deleted">
 customer.subscription.deleted
 </option>
 <option value="invoice.paid">invoice.paid</option>
 <option value="invoice.payment_failed">invoice.payment_failed</option>
 </select>
 </Field>
 <button
 type="button"
 className={btnPrimary}
 disabled={!selectedOrg}
 onClick={() =>
 sandboxAction("stripe-simulate", {
 orgId: selectedOrg,
 eventType: stripeEvent,
 })
 }
 >
 Simulate webhook
 </button>
 </Card>

 <Card className="space-y-3 lg:col-span-2">
 <h2 className="text-sm font-semibold text-pp-text">Dev flags (in-process)</h2>
 <p className="text-xs text-pp-muted">
 Toggles apply to this Node process only — reset on restart. Not persisted to .env.
 </p>
 <div className="flex flex-wrap gap-3 text-sm">
 <label className="flex items-center gap-2 text-pp-secondary">
 <input
 type="checkbox"
 checked={flags?.disableRateLimit ?? false}
 onChange={(e) =>
 sandboxAction("flags", {
 flags: { disableRateLimit: e.target.checked },
 })
 }
 />
 Disable rate limits
 </label>
 <Field label="OCR mode override">
 <select
 className={inputCls}
 value={flags?.aiModeOverride ?? ""}
 onChange={(e) =>
 sandboxAction("flags", {
 flags: {
 aiModeOverride: e.target.value === "" ? null : e.target.value,
 },
 })
 }
 >
 <option value="">(follow env)</option>
 <option value="local">local</option>
 <option value="anthropic">anthropic</option>
 <option value="off">off</option>
 </select>
 </Field>
 <Field label="Billing dev mock">
 <select
 className={inputCls}
 value={
 flags?.billingDevMock === null || flags?.billingDevMock === undefined
 ? ""
 : flags.billingDevMock
 ? "1"
 : "0"
 }
 onChange={(e) =>
 sandboxAction("flags", {
 flags: {
 billingDevMock:
 e.target.value === "" ? null : e.target.value === "1",
 },
 })
 }
 >
 <option value="">(follow env)</option>
 <option value="1">force on</option>
 <option value="0">force off</option>
 </select>
 </Field>
 <button
 type="button"
 className={btnSecondary}
 onClick={() => sandboxAction("flags-reset")}
 >
 Reset flags
 </button>
 </div>
 </Card>

 {sandboxOut && (
 <Card className="lg:col-span-2">
 <p className="mb-2 text-xs text-pp-muted">Sandbox output</p>
 <pre className="max-h-80 overflow-auto border border-pp-border bg-pp-bg p-3 pp-track text-[11px] text-pp-secondary whitespace-pre-wrap">
 {sandboxOut}
 </pre>
 </Card>
 )}
 </div>
 )}

 {tab === "tutorials" && <AdminTutorialsPanel />}
 </main>
 );
}
