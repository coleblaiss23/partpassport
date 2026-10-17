import { createHmac, timingSafeEqual } from "crypto";
import {
  planFromPriceId,
  stripePriceIdMapFromEnv,
  type StripePriceIdMap,
} from "@/lib/billing";
import type { PlanId } from "@/lib/planLimits";

/** Verifies a Stripe webhook signature header ("t=...,v1=...") against the raw request body. */
export function verifyStripeSignature(
  payload: string,
  header: string | null,
  secret: string,
  toleranceSec = 300,
  nowMs = Date.now()
): boolean {
  if (!header || !secret) return false;
  const items = header.split(",").map((p) => p.trim().split("="));
  const t = items.find(([k]) => k === "t")?.[1];
  const sigs = items.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!t || !sigs.length || Math.abs(nowMs / 1000 - Number(t)) > toleranceSec) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex");
  return sigs.some(
    (s) => s.length === expected.length && timingSafeEqual(Buffer.from(s), Buffer.from(expected))
  );
}

export type OrgMatch = { orgId?: string; customerId?: string; subId?: string };
export type OrgPatch = {
  plan?: PlanId;
  subStatus?: string;
  stripeCustomerId?: string;
  stripeSubId?: string;
  currentPeriodEnd?: Date | null;
  trialEndsAt?: Date | null;
};
export type StripeObject = Record<string, unknown>;
export type StripeEventLike = { id: string; type: string; data: { object: StripeObject } };
const str = (v: unknown) => (typeof v === "string" ? v : undefined);

const LIVE = ["active", "trialing", "past_due"];
const periodEnd = (o: StripeObject) => {
  const items = o.items as { data?: { current_period_end?: unknown }[] } | undefined;
  const t = o.current_period_end ?? items?.data?.[0]?.current_period_end;
  return typeof t === "number" ? new Date(t * 1000) : null;
};

const trialEnd = (o: StripeObject): Date | null | undefined => {
  const t = o.trial_end;
  if (t === null) return null;
  if (typeof t === "number") return new Date(t * 1000);
  return undefined;
};

function planFromMetadata(o: StripeObject): PlanId | undefined {
  const meta = o.metadata as Record<string, unknown> | undefined;
  const raw = typeof meta?.plan === "string" ? meta.plan.toUpperCase() : "";
  if (raw === "STARTER" || raw === "PILOT") return "STARTER";
  if (raw === "PROFESSIONAL" || raw === "PRO") return "PROFESSIONAL";
  if (raw === "ENTERPRISE") return "ENTERPRISE";
  return undefined;
}

function planFromCheckoutMetadata(o: StripeObject): PlanId {
  return planFromMetadata(o) ?? "PROFESSIONAL";
}

function subscriptionPriceId(o: StripeObject): string | undefined {
  const items = o.items as { data?: { price?: { id?: unknown } }[] } | undefined;
  return str(items?.data?.[0]?.price?.id);
}

function resolveLivePlan(
  o: StripeObject,
  priceMap: StripePriceIdMap,
  eventId: string,
  eventType: string
): PlanId | undefined {
  const fromPrice = planFromPriceId(subscriptionPriceId(o), priceMap);
  if (fromPrice) return fromPrice;
  const fromMeta = planFromMetadata(o);
  if (fromMeta) return fromMeta;
  console.warn(
    `[stripe] ${eventType} ${eventId}: unknown price id ${subscriptionPriceId(o) ?? "(none)"}; leaving plan unchanged`
  );
  return undefined;
}

/** Decides how a Stripe event changes an organization. Pure, so it can be unit tested. */
export function interpretStripeEvent(
  evt: StripeEventLike,
  priceMap: StripePriceIdMap = stripePriceIdMapFromEnv()
): { match: OrgMatch; patch: OrgPatch } | null {
  const o = evt.data.object;
  switch (evt.type) {
    case "checkout.session.completed":
      if (o.mode !== "subscription") return null;
      return {
        match: { orgId: str(o.client_reference_id) || undefined, customerId: str(o.customer) },
        patch: {
          plan: planFromCheckoutMetadata(o),
          subStatus: "active",
          stripeCustomerId: str(o.customer),
          stripeSubId: str(o.subscription),
        },
      };
    case "customer.subscription.created":
    case "customer.subscription.updated": {
      const status = str(o.status) ?? "";
      const patch: OrgPatch = {
        subStatus: status,
        currentPeriodEnd: periodEnd(o),
      };
      const trial = trialEnd(o);
      if (trial !== undefined) patch.trialEndsAt = trial;

      if (LIVE.includes(status)) {
        const plan = resolveLivePlan(o, priceMap, evt.id, evt.type);
        if (plan) patch.plan = plan;
      } else {
        patch.plan = "STARTER";
      }
      return {
        match: { subId: str(o.id), customerId: str(o.customer) },
        patch,
      };
    }
    case "customer.subscription.deleted":
      return {
        match: { subId: str(o.id), customerId: str(o.customer) },
        patch: {
          subStatus: "canceled",
          plan: "STARTER",
          currentPeriodEnd: periodEnd(o),
          trialEndsAt: null,
        },
      };
    case "invoice.payment_failed":
      return { match: { customerId: str(o.customer) }, patch: { subStatus: "past_due" } };
    case "invoice.paid":
      return { match: { customerId: str(o.customer) }, patch: { subStatus: "active" } };
    default:
      return null;
  }
}
