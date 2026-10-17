import { describe, it, expect, vi, afterEach } from "vitest";
import { createHmac } from "crypto";

import {
  interpretStripeEvent,
  verifyStripeSignature,
  type OrgPatch,
  type StripeEventLike,
} from "./stripe";
import type { StripePriceIdMap } from "./billing";
import type { PlanId } from "./planLimits";

const PRICE_MAP: StripePriceIdMap = {
  starter: "price_starter",
  professional: "price_pro",
  enterprise: "price_ent",
};

function subEvent(
  type: "customer.subscription.created" | "customer.subscription.updated",
  opts: {
    status?: string;
    priceId?: string;
    metadataPlan?: string;
    trialEnd?: number | null;
    id?: string;
  } = {}
): StripeEventLike {
  const {
    status = "active",
    priceId = "price_pro",
    metadataPlan,
    trialEnd,
    id = "evt_sub",
  } = opts;
  const object: Record<string, unknown> = {
    id: "sub_1",
    customer: "cus_1",
    status,
    current_period_end: 1_800_000_000,
    items: { data: [{ price: { id: priceId } }] },
  };
  if (metadataPlan !== undefined) object.metadata = { plan: metadataPlan };
  if (trialEnd !== undefined) object.trial_end = trialEnd;
  return { id, type, data: { object } };
}

function applyPatch(state: OrgPatch, patch: OrgPatch): OrgPatch {
  return { ...state, ...patch };
}

describe("verifyStripeSignature", () => {
  const secret = "whsec_test";
  const body = '{"id":"evt_1"}';
  const sign = (t: number, s = secret) =>
    `t=${t},v1=${createHmac("sha256", s).update(`${t}.${body}`).digest("hex")}`;
  const now = 1_800_000_000_000;

  it("accepts a valid, fresh signature", () => {
    expect(verifyStripeSignature(body, sign(now / 1000), secret, 300, now)).toBe(true);
  });

  it("rejects wrong secret", () => {
    expect(verifyStripeSignature(body, sign(now / 1000, "other"), secret, 300, now)).toBe(false);
  });

  it("rejects stale timestamp", () => {
    expect(verifyStripeSignature(body, sign(now / 1000 - 1000), secret, 300, now)).toBe(false);
  });
});

describe("planFromPriceId via interpretStripeEvent", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ["price_starter", "STARTER"],
    ["price_pro", "PROFESSIONAL"],
    ["price_ent", "ENTERPRISE"],
  ] as const)("subscription.created with %s maps to %s", (priceId, plan) => {
    const r = interpretStripeEvent(subEvent("customer.subscription.created", { priceId }), PRICE_MAP);
    expect(r?.patch.plan).toBe(plan);
    expect(r?.patch.subStatus).toBe("active");
  });

  it("unknown price id leaves plan out of the patch and warns", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const r = interpretStripeEvent(
      subEvent("customer.subscription.created", { priceId: "price_unknown" }),
      PRICE_MAP
    );
    expect(r?.patch).not.toHaveProperty("plan");
    expect(r?.patch.subStatus).toBe("active");
    expect(warn).toHaveBeenCalled();
  });

  it("falls back to metadata.plan when price id is unknown", () => {
    const r = interpretStripeEvent(
      subEvent("customer.subscription.created", {
        priceId: "price_unknown",
        metadataPlan: "STARTER",
      }),
      PRICE_MAP
    );
    expect(r?.patch.plan).toBe("STARTER");
  });

  it("canceled / unpaid / incomplete_expired set STARTER", () => {
    for (const status of ["canceled", "unpaid", "incomplete_expired"]) {
      const r = interpretStripeEvent(
        subEvent("customer.subscription.updated", { status, priceId: "price_ent" }),
        PRICE_MAP
      );
      expect(r?.patch).toMatchObject({ plan: "STARTER", subStatus: status });
    }
  });

  it("customer.subscription.deleted sets STARTER", () => {
    const r = interpretStripeEvent(
      {
        id: "e",
        type: "customer.subscription.deleted",
        data: { object: { id: "sub_1", customer: "cus_1", current_period_end: 1_800_000_000 } },
      },
      PRICE_MAP
    );
    expect(r?.patch).toMatchObject({ plan: "STARTER", subStatus: "canceled" });
  });

  it("mirrors trial_end onto trialEndsAt", () => {
    const r = interpretStripeEvent(
      subEvent("customer.subscription.created", {
        status: "trialing",
        priceId: "price_starter",
        trialEnd: 1_800_100_000,
      }),
      PRICE_MAP
    );
    expect(r?.patch.subStatus).toBe("trialing");
    expect(r?.patch.plan).toBe("STARTER");
    expect(r?.patch.trialEndsAt).toEqual(new Date(1_800_100_000 * 1000));
  });
});

describe("checkout then subscription order independence", () => {
  const checkout = (plan: PlanId): StripeEventLike => ({
    id: "evt_co",
    type: "checkout.session.completed",
    data: {
      object: {
        mode: "subscription",
        client_reference_id: "org1",
        customer: "cus_1",
        subscription: "sub_1",
        metadata: { plan },
      },
    },
  });

  const priceFor: Record<PlanId, string> = {
    STARTER: "price_starter",
    PROFESSIONAL: "price_pro",
    ENTERPRISE: "price_ent",
  };

  it.each(["STARTER", "PROFESSIONAL", "ENTERPRISE"] as PlanId[])(
    "checkout then subscription.created ends on %s",
    (plan) => {
      let state: OrgPatch = {};
      const a = interpretStripeEvent(checkout(plan), PRICE_MAP);
      const b = interpretStripeEvent(
        subEvent("customer.subscription.created", { priceId: priceFor[plan] }),
        PRICE_MAP
      );
      state = applyPatch(applyPatch(state, a!.patch), b!.patch);
      expect(state.plan).toBe(plan);
    }
  );

  it.each(["STARTER", "PROFESSIONAL", "ENTERPRISE"] as PlanId[])(
    "subscription.created then checkout ends on %s",
    (plan) => {
      let state: OrgPatch = {};
      const a = interpretStripeEvent(
        subEvent("customer.subscription.created", { priceId: priceFor[plan] }),
        PRICE_MAP
      );
      const b = interpretStripeEvent(checkout(plan), PRICE_MAP);
      state = applyPatch(applyPatch(state, a!.patch), b!.patch);
      expect(state.plan).toBe(plan);
    }
  );
});
