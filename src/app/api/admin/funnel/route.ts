import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { adminFunnelSummary } from "@/lib/funnel";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!requireAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const days = Math.min(90, Math.max(1, Number(url.searchParams.get("days") ?? 30) || 30));
  const summary = await adminFunnelSummary(days);
  return NextResponse.json(summary);
}
