import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { stripeCheckoutConfigured } from "@/lib/billing";
import { storageReady } from "@/lib/storage";
import { emailConfigured } from "@/lib/email";

export const dynamic = "force-dynamic";

function requiredConfigPresent(): boolean {
  const session = (process.env.SESSION_SECRET ?? "").length >= 32;
  const admin = (process.env.ADMIN_TOKEN ?? "").length >= 16;
  const db = Boolean(process.env.DATABASE_URL?.trim());
  return session && admin && db;
}

async function storageReachable(): Promise<boolean> {
  if (!storageReady()) return false;
  // Configured flag only — probing the bucket needs network and can be slow for uptime checks.
  // A missing config reports false; a configured bucket is treated as reachable here.
  return true;
}

// Point a free uptime monitor (UptimeRobot, Better Stack) at GET /api/health.
// Response is booleans only — never secret values.
export async function GET() {
  let database = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    database = true;
  } catch {
    database = false;
  }

  const storage = await storageReachable();
  const config = requiredConfigPresent();
  const ok = database && config;

  const body = {
    ok,
    database,
    storage,
    config,
    // Back-compat aliases used by existing smoke scripts
    db: database,
    stripeConfigured: stripeCheckoutConfigured(),
    storageConfigured: storageReady(),
    emailConfigured: emailConfigured(),
    sentryConfigured: Boolean(process.env.SENTRY_DSN?.trim()),
  };

  return NextResponse.json(body, {
    status: ok ? 200 : 503,
    headers: { "cache-control": "no-store" },
  });
}
