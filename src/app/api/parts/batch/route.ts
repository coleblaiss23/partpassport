import { NextResponse } from "next/server";
import { commitBatch, MAX_BATCH } from "@/lib/batch";
import { gate } from "@/lib/usage";
import { PLAN_LIMITS } from "@/lib/planLimits";
import { rateLimit } from "@/lib/rateLimit";
import { orgFromRequest, readJson, unauthorized } from "@/lib/api";
import { withApiVersion } from "@/lib/apiVersion";

export async function POST(request: Request) {
 const org = await orgFromRequest(request);
 if (!org) return unauthorized();
 if (!(await rateLimit(`batch:${org.id}`, 120, 60_000))) {
  return withApiVersion(NextResponse.json({ error: "Rate limit: 120 batch requests per minute" }, { status: 429 }));
 }
 const b = await readJson(request);
 if (!b || !Array.isArray(b.items) || !b.items.length) {
  return withApiVersion(NextResponse.json({ error: "items array required" }, { status: 400 }));
 }
 if (b.items.length > MAX_BATCH) {
  return withApiVersion(NextResponse.json({ error: `At most ${MAX_BATCH} items per request` }, { status: 400 }));
 }
 const g = await gate(org, "registrations"); // re-checked so saved drafts cannot skip the plan limit
 const allowance = Math.max(0, PLAN_LIMITS[g.plan].registrations - g.usage.registrations);
 return withApiVersion(NextResponse.json({ results: await commitBatch(org, b.items as Parameters<typeof commitBatch>[1], allowance) }));
}
