import { prisma } from "@/lib/prisma";
import { stripeCheckoutConfigured } from "@/lib/billing";

export function normalizeDiscountCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 32);
}

export function discountIsUsable(d: {
  active: boolean;
  expiresAt: Date | null;
  maxRedemptions: number | null;
  redemptionCount: number;
}): { ok: true } | { ok: false; error: string } {
  if (!d.active) return { ok: false, error: "Code is inactive" };
  if (d.expiresAt && d.expiresAt.getTime() < Date.now()) {
    return { ok: false, error: "Code has expired" };
  }
  if (d.maxRedemptions != null && d.redemptionCount >= d.maxRedemptions) {
    return { ok: false, error: "Code has reached its redemption limit" };
  }
  return { ok: true };
}

function stripeCouponIdForCode(code: string): string {
  return `pp_${code.toLowerCase()}`.slice(0, 40);
}

async function createStripeCoupon(code: string, percentOff: number): Promise<string | null> {
  if (!stripeCheckoutConfigured()) return null;
  const key = process.env.STRIPE_SECRET_KEY!;
  const id = stripeCouponIdForCode(code);
  const params = new URLSearchParams({
    id,
    percent_off: String(percentOff),
    duration: "once",
    name: `SerialAV ${code}`,
  });
  const r = await fetch("https://api.stripe.com/v1/coupons", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params,
  });
  const j = (await r.json()) as { id?: string };
  if (r.ok && j.id) return j.id;

  const get = await fetch(`https://api.stripe.com/v1/coupons/${id}`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  const existing = (await get.json()) as { id?: string };
  if (get.ok && existing.id) return existing.id;
  console.error("[discounts] stripe coupon create failed", j);
  return null;
}

export async function createDiscountCode(input: {
  code: string;
  percentOff: number;
  maxRedemptions?: number | null;
  expiresAt?: Date | null;
  notes?: string | null;
}) {
  const code = normalizeDiscountCode(input.code);
  if (code.length < 3) throw new Error("Code must be at least 3 characters");
  if (!Number.isInteger(input.percentOff) || input.percentOff < 1 || input.percentOff > 100) {
    throw new Error("percentOff must be 1–100");
  }

  const stripeCouponId = await createStripeCoupon(code, input.percentOff);

  return prisma.discountCode.create({
    data: {
      code,
      percentOff: input.percentOff,
      maxRedemptions: input.maxRedemptions ?? null,
      expiresAt: input.expiresAt ?? null,
      notes: input.notes?.slice(0, 500) ?? null,
      stripeCouponId,
    },
  });
}

export async function listDiscountCodes() {
  return prisma.discountCode.findMany({ orderBy: { createdAt: "desc" } });
}

/** Validate + return coupon id for Stripe Checkout (does not increment yet). */
export async function resolveDiscountForCheckout(rawCode: string) {
  const code = normalizeDiscountCode(rawCode);
  if (!code) return { ok: false as const, error: "Invalid code" };
  const row = await prisma.discountCode.findUnique({ where: { code } });
  if (!row) return { ok: false as const, error: "Unknown code" };
  const usable = discountIsUsable(row);
  if (!usable.ok) return usable;
  return {
    ok: true as const,
    discount: row,
    stripeCouponId: row.stripeCouponId,
  };
}

export async function incrementDiscountRedemption(id: string) {
  return prisma.discountCode.update({
    where: { id },
    data: { redemptionCount: { increment: 1 } },
  });
}
