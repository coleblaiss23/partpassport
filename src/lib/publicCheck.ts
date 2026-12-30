import { prisma } from "@/lib/prisma";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Kill switch: feature runs only when PUBLIC_CHECK_ENABLED=1. */
export function publicCheckEnabled(): boolean {
  return process.env.PUBLIC_CHECK_ENABLED === "1";
}

export function publicCheckIpDailyLimit(): number {
  const n = Number(process.env.PUBLIC_CHECK_IP_DAILY);
  return Number.isFinite(n) && n > 0 ? n : 5;
}

export function publicCheckGlobalDailyLimit(): number {
  const n = Number(process.env.PUBLIC_CHECK_GLOBAL_DAILY);
  return Number.isFinite(n) && n > 0 ? n : 100;
}

export const PUBLIC_CHECK_MAX_BYTES = 10 * 1024 * 1024;

export function utcDayStart(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/** Anonymous usage count for today (UTC) — no PDF / extract retained. */
export async function publicChecksToday(now = new Date()): Promise<number> {
  return prisma.publicCheckUsage.count({ where: { createdAt: { gte: utcDayStart(now) } } });
}

export function publicCheckRateKeys(ip: string) {
  return {
    ip: `public-check:ip:${ip}`,
    global: "public-check:global",
    windowMs: DAY_MS,
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Optional email + explicit consent. Email stored only when both present. */
export function parsePublicCheckEmail(input: {
  email?: unknown;
  emailConsent?: unknown;
}): { ok: true; email: string | null } | { ok: false; error: string } {
  const raw = typeof input.email === "string" ? input.email.trim().toLowerCase().slice(0, 200) : "";
  if (!raw) return { ok: true, email: null };
  if (input.emailConsent !== true && input.emailConsent !== "true" && input.emailConsent !== "on") {
    return { ok: false, error: "Email requires explicit consent to send this report" };
  }
  if (!EMAIL_RE.test(raw)) return { ok: false, error: "Please enter a valid email" };
  return { ok: true, email: raw };
}
