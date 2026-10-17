import { prisma } from "@/lib/prisma";
import { normalizePlanId, type PlanId } from "@/lib/planLimits";
import { getAdminDevFlags } from "@/lib/adminFlags";

/** Real Stripe Checkout requires a secret key and at least one paid price id. */
export function stripeCheckoutConfigured(): boolean {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  const price =
    process.env.STRIPE_PRICE_PROFESSIONAL?.trim() ||
    process.env.STRIPE_PRICE_STARTER?.trim() ||
    process.env.STRIPE_PRICE_PRO?.trim();
  return Boolean(key && price);
}

export function stripePortalConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}

export function stripePriceIdForPlan(plan: PlanId): string | null {
  if (plan === "STARTER") {
    return process.env.STRIPE_PRICE_STARTER?.trim() || null;
  }
  if (plan === "PROFESSIONAL") {
    return (
      process.env.STRIPE_PRICE_PROFESSIONAL?.trim() ||
      process.env.STRIPE_PRICE_PRO?.trim() ||
      null
    );
  }
  return process.env.STRIPE_PRICE_ENTERPRISE?.trim() || null;
}

/** Env → price-id map used to reverse-map Stripe subscription items to plans. */
export type StripePriceIdMap = {
  starter?: string | null;
  professional?: string | null;
  enterprise?: string | null;
};

export function stripePriceIdMapFromEnv(
  env: NodeJS.ProcessEnv = process.env
): StripePriceIdMap {
  return {
    starter: env.STRIPE_PRICE_STARTER?.trim() || null,
    professional:
      env.STRIPE_PRICE_PROFESSIONAL?.trim() ||
      env.STRIPE_PRICE_PRO?.trim() ||
      null,
    enterprise: env.STRIPE_PRICE_ENTERPRISE?.trim() || null,
  };
}

/** Reverse-map a Stripe price id to a plan. Returns undefined when unknown. */
export function planFromPriceId(
  priceId: string | null | undefined,
  map: StripePriceIdMap
): PlanId | undefined {
  if (!priceId) return undefined;
  if (map.starter && priceId === map.starter) return "STARTER";
  if (map.professional && priceId === map.professional) return "PROFESSIONAL";
  if (map.enterprise && priceId === map.enterprise) return "ENTERPRISE";
  return undefined;
}

/**
 * Local / test billing without Stripe.
 * - Admin sandbox billingDevMock override (in-process)
 * - Enabled when BILLING_DEV_MOCK=1 (or true/on)
 * - Enabled by default outside production when Stripe is incomplete
 * - Disabled when BILLING_DEV_MOCK=0/off/false
 * - Never enabled in production unless admin override (still blocked below)
 */
export function billingDevMockEnabled(): boolean {
  const override = getAdminDevFlags().billingDevMock;
  if (typeof override === "boolean") {
    if (process.env.NODE_ENV === "production" && override) return false;
    return override;
  }
  if (process.env.NODE_ENV === "production") return false;
  const flag = (process.env.BILLING_DEV_MOCK ?? "").toLowerCase().trim();
  if (flag === "0" || flag === "off" || flag === "false") return false;
  if (flag === "1" || flag === "true" || flag === "on" || flag === "yes") return true;
  return !stripeCheckoutConfigured();
}

export function isDevStripeCustomer(customerId: string | null | undefined): boolean {
  return Boolean(customerId?.startsWith("dev_cus_"));
}

/** Upgrade or change plan locally when Stripe is not configured. */
export async function applyDevPlan(orgId: string, plan: PlanId) {
  const normalized = normalizePlanId(plan);
  const org = await prisma.organization.update({
    where: { id: orgId },
    data: {
      plan: normalized,
      subStatus: "active",
      stripeCustomerId: `dev_cus_${orgId.slice(0, 18)}`,
      stripeSubId: `dev_sub_${orgId.slice(0, 18)}`,
      currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000),
    },
  });
  await prisma.auditLog.create({
    data: {
      organizationId: orgId,
      action: "BILLING_UPDATED",
      meta: JSON.stringify({ source: "billing_dev_mock", plan: normalized }),
    },
  });
  return org;
}

/** @deprecated use applyDevPlan */
export async function applyDevProUpgrade(orgId: string) {
  return applyDevPlan(orgId, "PROFESSIONAL");
}
