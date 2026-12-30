"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { btnPrimary, btnSecondary, inputCls } from "@/components/ui";
import type { PlanId } from "@/lib/planLimits";
import { normalizePlanId } from "@/lib/planLimits";
import { trackFunnel } from "@/lib/analytics";
import {
  funnelSessionKeyClient,
  markCheckoutStartedClient,
} from "@/components/PricingFunnelBeacon";

type Tier = {
  id: PlanId;
  name: string;
  price: string;
  per?: string;
  note: string;
  features: string[];
  highlight?: boolean;
  cta: "current" | "checkout" | "contact";
};

export function PricingMatrix({
  currentPlan,
  orgId,
  mock,
  stripeReady,
  mode = "billing",
  selfServe = process.env.NEXT_PUBLIC_SELF_SERVE === "1" ||
    process.env.NEXT_PUBLIC_SELF_SERVE === "true",
}: {
  currentPlan?: string | null;
  orgId?: string | null;
  mock?: boolean;
  stripeReady?: boolean;
  mode?: "billing" | "public";
  /** When false (pilot launch), public CTAs go to request-access instead of checkout. */
  selfServe?: boolean;
}) {
  const router = useRouter();
  const current = currentPlan ? normalizePlanId(currentPlan) : null;
  const [selected, setSelected] = useState<PlanId>(current ?? "PROFESSIONAL");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [discountCode, setDiscountCode] = useState("");
  const [needsName, setNeedsName] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [mockBusy, setMockBusy] = useState<string | null>(null);

  const tiers: Tier[] = [
    {
      id: "STARTER",
      name: "Starter",
      price: "$299",
      per: "/month",
      note: "Part 135 operators & flight schools getting started",
      features: [
        "Up to 5 aircraft tails",
        "Automated AD alerts",
        "Safety flag lookups",
        "Basic fleet tracking",
        "14-day free trial (card required)",
      ],
      cta: current === "STARTER" ? "current" : "checkout",
    },
    {
      id: "PROFESSIONAL",
      name: "Professional",
      price: "$599",
      per: "/month",
      note: "Unlimited fleet + OCR & compliance reports",
      features: [
        "Unlimited tail numbers",
        "Full-text AD applicability parsing",
        "Logbook / invoice OCR scanning",
        "Compliance audit reports",
        "Work order support",
      ],
      highlight: true,
      cta: current === "PROFESSIONAL" ? "current" : "checkout",
    },
    {
      id: "ENTERPRISE",
      name: "Enterprise / MRO Shop",
      price: "$899",
      per: "/month",
      note: "Multi-shop operations & Stripe invoicing",
      features: [
        "Multi-shop management",
        "Mechanic certificate tracking",
        "Custom work orders",
        "Stripe invoicing",
        "API webhooks",
      ],
      cta: current === "ENTERPRISE" ? "current" : "checkout",
    },
  ];

  async function applyMockPlan(plan: PlanId) {
    setMockBusy(plan);
    setErr("");
    try {
      const r = await fetch("/api/billing/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErr(j.error ?? "Could not update plan");
        setMockBusy(null);
        return;
      }
      setCheckoutOpen(false);
      setMockBusy(null);
      router.push(`/billing?updated=${plan}`);
      router.refresh();
    } catch {
      setErr("Network error. Please try again.");
      setMockBusy(null);
    }
  }

  async function startCheckout(plan: PlanId) {
    setBusy(true);
    setErr("");
    trackFunnel("checkout_started", { plan });
    markCheckoutStartedClient();
    try {
      const body: {
        plan: string;
        companyName?: string;
        discountCode?: string;
        funnelSessionKey?: string;
      } = { plan, funnelSessionKey: funnelSessionKeyClient() };
      if (companyName.trim()) body.companyName = companyName.trim();
      if (discountCode.trim()) body.discountCode = discountCode.trim();

      const r = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await r.json().catch(() => ({}));

      if (r.status === 401 && j.needsCompanyName) {
        setNeedsName(true);
        setErr("Enter your company name to continue.");
        setBusy(false);
        return;
      }
      if (!r.ok || !j.url) {
        setErr(j.error ?? "Checkout failed.");
        setBusy(false);
        return;
      }
      const url = String(j.url);
      if (url.startsWith("http://") || url.startsWith("https://")) {
        window.location.href = url;
        return;
      }
      setCheckoutOpen(false);
      router.push(url);
      router.refresh();
    } catch {
      setErr("Network error. Please try again.");
      setBusy(false);
    }
  }

  const sel = tiers.find((t) => t.id === selected) ?? tiers[1];
  const publicPilotCta = mode === "public" && !orgId && !selfServe;
  const purchaseLabel = publicPilotCta
    ? "Request pilot access"
    : selfServe && mode === "public" && !orgId
      ? "Start 14-day free trial"
      : "Continue to purchase";

  function openPurchase() {
    setErr("");
    if (publicPilotCta) {
      router.push(`/request-access?plan=${sel.id.toLowerCase()}`);
      return;
    }
    setCheckoutOpen(true);
  }

  return (
    <div className="space-y-6">
      <div className="grid overflow-hidden rounded-pp border border-pp-border-strong md:grid-cols-3">
        {tiers.map((t) => {
          const isCurrent = current === t.id;
          const isSelected = selected === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                setErr("");
                setSelected(t.id);
              }}
              className={`relative flex flex-col gap-4 border-b border-pp-border-strong p-6 text-left transition-colors last:border-b-0 md:border-b-0 md:border-r md:last:border-r-0 ${
                isSelected
                  ? "bg-pp-featured text-pp-featured-fg before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-pp-amber"
                  : "bg-pp-bg text-pp-text hover:bg-pp-surface"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3
                    className={`font-sans text-2xl font-semibold tracking-[-0.03em] ${
                      isSelected ? "text-pp-featured-fg" : "text-pp-text"
                    }`}
                  >
                    {t.name}
                  </h3>
                  <p
                    className={`mt-2 text-xs leading-relaxed ${
                      isSelected ? "text-pp-featured-muted" : "text-pp-secondary"
                    }`}
                  >
                    {t.note}
                  </p>
                </div>
                {isCurrent && (
                  <span
                    className={`shrink-0 text-xs font-medium ${
                      isSelected ? "text-pp-amber" : "text-pp-pass"
                    }`}
                  >
                    Current
                  </span>
                )}
                {t.highlight && !isCurrent && (
                  <span
                    className={`shrink-0 text-xs font-medium ${
                      isSelected ? "text-pp-featured-muted" : "text-pp-secondary"
                    }`}
                  >
                    Popular
                  </span>
                )}
              </div>
              <p
                className={`font-sans text-5xl font-semibold tracking-[-0.04em] ${
                  isSelected ? "text-pp-featured-fg" : "text-pp-text"
                }`}
              >
                {t.price}
                {t.per ? (
                  <span
                    className={`text-sm font-normal ${
                      isSelected ? "text-pp-featured-muted" : "text-pp-muted"
                    }`}
                  >
                    {t.per}
                  </span>
                ) : null}
              </p>
              <ul
                className={`flex-1 space-y-1.5 text-sm ${
                  isSelected ? "text-pp-featured-muted" : "text-pp-secondary"
                }`}
              >
                {t.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              <span
                className={`text-[12px] font-medium ${
                  isSelected ? "text-pp-amber" : "text-pp-muted"
                }`}
              >
                {isSelected ? (isCurrent ? "Current plan" : "Selected") : "Select →"}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={openPurchase} className={`${btnPrimary} w-full sm:w-auto`}>
          {purchaseLabel}
          <span className="font-normal opacity-80">· {sel.name}</span>
        </button>
        {mode === "public" && !orgId && (
          <Link href="/request-access?plan=enterprise" className={`${btnSecondary} w-full sm:w-auto`}>
            Talk to sales
          </Link>
        )}
      </div>
      {err && !checkoutOpen && <p className="text-xs text-pp-danger-fg">{err}</p>}

      {checkoutOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-summary-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCheckoutOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-pp border border-pp-border-strong bg-pp-bg p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-pp-muted">Payment summary</p>
                <h2 id="payment-summary-title" className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-pp-text">
                  {sel.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="text-sm text-pp-secondary hover:text-pp-text"
              >
                Close
              </button>
            </div>

            <div className="mt-4 rounded-pp bg-pp-surface p-4">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-pp-secondary">Plan</span>
                <span className="text-sm font-medium text-pp-text">{sel.name}</span>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="text-sm text-pp-secondary">Amount</span>
                <span className="text-2xl font-semibold tracking-[-0.03em] text-pp-text">
                  {sel.price}
                  {sel.per ? <span className="text-sm font-normal text-pp-secondary">{sel.per}</span> : null}
                </span>
              </div>
              {mode === "public" && !orgId && selfServe && (
                <p className="mt-3 border-t border-pp-border pt-3 text-xs leading-relaxed text-pp-secondary">
                  14-day free trial. Card required. You won&apos;t be charged until the trial ends.
                  Cancel anytime in Billing.
                </p>
              )}
              {mode === "public" && !orgId && !selfServe && (
                <p className="mt-3 border-t border-pp-border pt-3 text-xs leading-relaxed text-pp-secondary">
                  Pilot onboarding is sales-led. Request access and we will provision your
                  organization.
                </p>
              )}
            </div>

            {mock && mode === "billing" && (
              <div className="mt-4 border border-[#B45309] bg-pp-warn-bg p-3 text-xs text-pp-warn-fg">
                Local billing mock — selecting a plan updates your org without Stripe. Payment
                inputs stay separate from plan tiers.
              </div>
            )}

            {!mock && !stripeReady && sel.cta === "checkout" && (
              <p className="mt-4 text-xs text-pp-danger-fg">
                Stripe is not configured. Set STRIPE_SECRET_KEY and STRIPE_PRICE_* ids, or enable
                BILLING_DEV_MOCK=1.
              </p>
            )}

            {needsName && (
              <div className="mt-4 space-y-1">
                <label className="text-xs font-medium text-pp-secondary">
                  Company / Repair Station Name
                </label>
                <input
                  className={inputCls}
                  placeholder="e.g. Apex Aero Repair"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  autoFocus
                  disabled={busy}
                />
              </div>
            )}

            {sel.cta === "checkout" && (
              <div className="mt-4 space-y-1">
                <label className="text-xs font-medium text-pp-secondary">
                  Discount code (optional)
                </label>
                <input
                  className={inputCls}
                  placeholder="e.g. LAUNCH20"
                  value={discountCode}
                  onChange={(e) => setDiscountCode(e.target.value)}
                  disabled={busy}
                  autoComplete="off"
                />
              </div>
            )}

            {err && <p className="mt-3 text-xs text-pp-danger-fg">{err}</p>}

            <div className="mt-5 space-y-2">
              {sel.cta === "current" && (
                <p className="text-center text-sm text-pp-secondary">This is your current plan.</p>
              )}
              {sel.cta === "checkout" && mock && mode === "billing" && (
                <button
                  type="button"
                  disabled={mockBusy !== null}
                  onClick={() => applyMockPlan(sel.id)}
                  className={`${btnPrimary} w-full text-base`}
                >
                  {mockBusy === sel.id ? "Applying…" : `Switch to ${sel.name}`}
                </button>
              )}
              {sel.cta === "checkout" &&
                !(mock && mode === "billing") &&
                (orgId || selfServe) && (
                <button
                  type="button"
                  disabled={busy || (!stripeReady && !mock && !orgId)}
                  onClick={() => {
                    if (!orgId && !companyName.trim()) {
                      setNeedsName(true);
                      setErr("Enter your company name to continue.");
                      return;
                    }
                    startCheckout(sel.id);
                  }}
                  className={`${btnPrimary} w-full text-base`}
                >
                  {busy ? "Working…" : "Continue to payment"}
                </button>
              )}
              {sel.cta === "checkout" && !orgId && mode === "public" && !selfServe && (
                <Link
                  href={`/request-access?plan=${sel.id.toLowerCase()}`}
                  className={`${btnPrimary} w-full`}
                >
                  Request pilot access
                </Link>
              )}
              {!orgId && mode === "public" && selfServe && (
                <Link href={`/signup?plan=${sel.id.toLowerCase()}`} className={`${btnSecondary} w-full`}>
                  Or start with signup
                </Link>
              )}
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className={`${btnSecondary} w-full`}
              >
                Back to plans
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
