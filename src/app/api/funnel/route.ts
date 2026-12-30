import { NextResponse } from "next/server";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { isFunnelEvent, recordFunnelHit } from "@/lib/funnel";

export const dynamic = "force-dynamic";

/**
 * Public first-party funnel beacon (no auth). Rate-limited. No PII allowed.
 * Used by the owner CRM for pricing abandon / convert stats.
 */
export async function POST(req: Request) {
  if (!(await rateLimit(`funnel:${clientIp(req)}`, 60, 60_000))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const event = typeof body?.event === "string" ? body.event.trim() : "";
  if (!isFunnelEvent(event)) {
    return NextResponse.json({ error: "Unknown event" }, { status: 400 });
  }

  const path = typeof body?.path === "string" ? body.path : null;
  const sessionKey = typeof body?.sessionKey === "string" ? body.sessionKey.trim() : null;
  const propsRaw = body?.props && typeof body.props === "object" ? body.props : null;
  const props: Record<string, string> | null = propsRaw
    ? Object.fromEntries(
        Object.entries(propsRaw as Record<string, unknown>)
          .filter(([, v]) => typeof v === "string" || typeof v === "number")
          .map(([k, v]) => [k, String(v)]),
      )
    : null;

  try {
    await recordFunnelHit({ event, path, props, sessionKey });
  } catch (e) {
    console.error("[funnel]", e);
    return NextResponse.json({ error: "Failed to record" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
