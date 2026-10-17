import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { stripeCheckoutConfigured } from "@/lib/billing";
import { storageReady } from "@/lib/storage";

export const dynamic = "force-dynamic";

// Point an uptime monitor (UptimeRobot, Better Stack) at /api/health
export async function GET() {
  let db = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    db = true;
  } catch {
    db = false;
  }

  const body = {
    ok: db,
    db,
    stripeConfigured: stripeCheckoutConfigured(),
    storageConfigured: storageReady(),
  };

  return NextResponse.json(body, { status: db ? 200 : 503 });
}
