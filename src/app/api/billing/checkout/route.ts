import { NextResponse } from "next/server";
import { orgFromRequest } from "@/lib/api";
import {
  applyDevPlan,
  billingDevMockEnabled,
  stripeCheckoutConfigured,
  stripePriceIdForPlan,
} from "@/lib/billing";
import {
  incrementDiscountRedemption,
  resolveDiscountForCheckout,
} from "@/lib/discounts";
import { createOrgWithKeys } from "@/lib/orgs";
import { normalizePlanId, type PlanId } from "@/lib/planLimits";
import { selfServeEnabled } from "@/lib/selfServe";
import { makeSession, SESSION_COOKIE, SESSION_MAX_AGE } from "@/lib/session";
import { recordFunnelHit } from "@/lib/funnel";

const cookieOpts = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_MAX_AGE,
};

function withSession(res: NextResponse, token: string | null) {
  if (token) res.cookies.set(SESSION_COOKIE, token, cookieOpts);
  return res;
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const companyName = typeof body?.companyName === "string" ? body.companyName.trim() : "";
  const contactEmail =
    typeof body?.contactEmail === "string" ? body.contactEmail.trim().toLowerCase() : "";
  const plan = normalizePlanId(typeof body?.plan === "string" ? body.plan : "PROFESSIONAL");
  const discountRaw = typeof body?.discountCode === "string" ? body.discountCode : "";
  const funnelSession =
    typeof body?.funnelSessionKey === "string" ? body.funnelSessionKey.trim().slice(0, 64) : null;

  let org = await orgFromRequest(request);
  let sessionToken: string | null = null;

  if (!org) {
    if (!selfServeEnabled()) {
      return NextResponse.json(
        {
          error:
            "Self-serve signup is closed. Request pilot access and we will provision your organization.",
          requestAccess: true,
        },
        { status: 403 },
      );
    }
    if (!companyName || companyName.length < 2 || companyName.length > 120) {
      return NextResponse.json(
        { error: "Company name is required", needsCompanyName: true },
        { status: 401 },
      );
    }
    // Self-serve: placeholder key only. Real signing key is generated in the browser at /dashboard/setup.
    const created = await createOrgWithKeys(companyName, "STARTER", {
      withSecrets: false,
      contactEmail: contactEmail || null,
    });
    org = created.org;
    try {
      sessionToken = makeSession(org.id);
    } catch (e) {
      return NextResponse.json({ error: (e as Error).message }, { status: 500 });
    }
  }

  const base = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;

  let resolvedDiscount: Awaited<ReturnType<typeof resolveDiscountForCheckout>> | null = null;
  if (discountRaw.trim()) {
    resolvedDiscount = await resolveDiscountForCheckout(discountRaw);
    if (!resolvedDiscount.ok) {
      return NextResponse.json({ error: resolvedDiscount.error }, { status: 400 });
    }
  }

  void recordFunnelHit({
    event: "checkout_started",
    path: "/pricing",
    props: { plan, ...(discountRaw ? { discount: discountRaw.slice(0, 32) } : {}) },
    sessionKey: funnelSession,
  }).catch(() => {});

  // Local / test fallback when Stripe is not configured.
  if (!stripeCheckoutConfigured()) {
    if (!billingDevMockEnabled()) {
      return NextResponse.json(
        {
          error:
            "Checkout is not configured (missing STRIPE_SECRET_KEY or Stripe price ids)",
        },
        { status: 503 },
      );
    }
    await applyDevPlan(org.id, plan);
    if (resolvedDiscount?.ok) {
      await incrementDiscountRedemption(resolvedDiscount.discount.id).catch(() => {});
    }
    return withSession(
      NextResponse.json({
        url: `/checkout?success=1&plan=${plan}&dev=1`,
        devMock: true,
        discountApplied: resolvedDiscount?.ok
          ? resolvedDiscount.discount.percentOff
          : undefined,
      }),
      sessionToken,
    );
  }

  const priceId = stripePriceIdForPlan(plan as PlanId);
  if (!priceId) {
    return NextResponse.json(
      { error: `No Stripe price configured for plan ${plan}` },
      { status: 503 },
    );
  }

  const key = process.env.STRIPE_SECRET_KEY!;
  const params = new URLSearchParams({
    mode: "subscription",
    "line_items[0][price]": priceId,
    "line_items[0][quantity]": "1",
    success_url: `${base}/dashboard/setup?checkout=success`,
    cancel_url: `${base}/pricing?checkout=cancel`,
    client_reference_id: org.id,
    "subscription_data[metadata][organizationId]": org.id,
    "subscription_data[metadata][plan]": plan,
    "metadata[plan]": plan,
  });
  // First subscription only: 14-day trial (card required, charge after trial).
  if (!org.stripeSubId) {
    params.set("subscription_data[trial_period_days]", "14");
  }
  if (org.stripeCustomerId) {
    params.set("customer", org.stripeCustomerId);
  } else {
    params.set("customer_creation", "always");
  }
  if (resolvedDiscount?.ok && resolvedDiscount.stripeCouponId) {
    params.set("discounts[0][coupon]", resolvedDiscount.stripeCouponId);
    params.set("metadata[discountCode]", resolvedDiscount.discount.code);
  } else if (resolvedDiscount?.ok && !resolvedDiscount.stripeCouponId) {
    return NextResponse.json(
      {
        error:
          "Discount code is valid locally but has no Stripe coupon yet. Re-create the code after Stripe is configured, or grant a lifetime plan from /admin.",
      },
      { status: 400 },
    );
  }
  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params,
  });
  const j = await r.json();
  if (!r.ok || !j.url) {
    console.error("[checkout]", j);
    return NextResponse.json({ error: "Could not create checkout session" }, { status: 502 });
  }
  if (resolvedDiscount?.ok) {
    await incrementDiscountRedemption(resolvedDiscount.discount.id).catch(() => {});
  }
  return withSession(NextResponse.json({ url: j.url as string }), sessionToken);
}
