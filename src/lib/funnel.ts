import { prisma } from "@/lib/prisma";

/** Events the public beacon + product may record (allowlist). */
export const FUNNEL_EVENTS = [
  "pricing_viewed",
  "pricing_left",
  "checkout_started",
  "checkout_canceled",
  "request_access_submitted",
  "signup_started",
  "public_check_completed",
] as const;

export type StoredFunnelEvent = (typeof FUNNEL_EVENTS)[number];

export function isFunnelEvent(v: string): v is StoredFunnelEvent {
  return (FUNNEL_EVENTS as readonly string[]).includes(v);
}

export async function recordFunnelHit(input: {
  event: StoredFunnelEvent;
  path?: string | null;
  props?: Record<string, string> | null;
  sessionKey?: string | null;
}) {
  const props =
    input.props && Object.keys(input.props).length
      ? JSON.stringify(
          Object.fromEntries(
            Object.entries(input.props)
              .slice(0, 8)
              .map(([k, v]) => [k.slice(0, 40), String(v).slice(0, 80)]),
          ),
        )
      : null;

  return prisma.funnelHit.create({
    data: {
      event: input.event,
      path: input.path?.slice(0, 200) ?? null,
      props,
      sessionKey: input.sessionKey?.slice(0, 64) ?? null,
    },
  });
}

export async function adminFunnelSummary(days = 30) {
  const since = new Date(Date.now() - days * 86_400_000);
  const rows = await prisma.funnelHit.groupBy({
    by: ["event"],
    where: { createdAt: { gte: since } },
    _count: { _all: true },
  });
  const counts = Object.fromEntries(rows.map((r) => [r.event, r._count._all])) as Record<
    string,
    number
  >;

  const pricingViewed = counts.pricing_viewed ?? 0;
  const checkoutStarted = counts.checkout_started ?? 0;
  const pricingLeft = counts.pricing_left ?? 0;
  const checkoutCanceled = counts.checkout_canceled ?? 0;

  // Unique sessions that viewed pricing but never started checkout (approx).
  const viewers = await prisma.funnelHit.findMany({
    where: { event: "pricing_viewed", createdAt: { gte: since }, sessionKey: { not: null } },
    select: { sessionKey: true },
    distinct: ["sessionKey"],
  });
  const starters = await prisma.funnelHit.findMany({
    where: { event: "checkout_started", createdAt: { gte: since }, sessionKey: { not: null } },
    select: { sessionKey: true },
    distinct: ["sessionKey"],
  });
  const starterSet = new Set(starters.map((s) => s.sessionKey));
  const abandonedSessions = viewers.filter((v) => v.sessionKey && !starterSet.has(v.sessionKey))
    .length;

  const recent = await prisma.funnelHit.findMany({
    orderBy: { createdAt: "desc" },
    take: 40,
    select: { id: true, event: true, path: true, props: true, createdAt: true },
  });

  return {
    days,
    counts,
    pricingViewed,
    checkoutStarted,
    pricingLeft,
    checkoutCanceled,
    abandonedPricingSessions: abandonedSessions,
    convertRate:
      pricingViewed > 0 ? Math.round((checkoutStarted / pricingViewed) * 1000) / 10 : null,
    recent: recent.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}
