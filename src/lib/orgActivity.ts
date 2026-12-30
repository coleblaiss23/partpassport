import { prisma } from "@/lib/prisma";
import { effectivePlan } from "@/lib/planLimits";
import { estimateAiCostUsd, estimateLocalAiCallUsd, type AiTokenUsage } from "@/lib/aiCost";

/** UTC midnight for the calendar day of `now`. */
export function utcDay(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export type OrgActivityDelta = {
  checksRun?: number;
  certificateUploads?: number;
  partsRegistered?: number;
  apiCalls?: number;
  aiCalls?: number;
  aiInputTokens?: number;
  aiOutputTokens?: number;
  estimatedAiCostUsd?: number;
  /** Opaque actor id (Clerk user id / session fingerprint). Never email or name. */
  actorId?: string | null;
};

function parseActorIds(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return v.filter((x): x is string => typeof x === "string" && x.length > 0 && x.length <= 128).slice(0, 500);
  } catch {
    return [];
  }
}

/**
 * Increment today's rollup for an organization. Fire-and-forget safe: callers may void the promise.
 * Stores counts and optional actor ids only — never document content, tokens, or keys.
 */
export async function bumpOrgActivity(organizationId: string, delta: OrgActivityDelta, now = new Date()) {
  if (!organizationId) return;
  const date = utcDay(now);
  const checksRun = delta.checksRun ?? 0;
  const certificateUploads = delta.certificateUploads ?? 0;
  const partsRegistered = delta.partsRegistered ?? 0;
  const apiCalls = delta.apiCalls ?? 0;
  const aiCalls = delta.aiCalls ?? 0;
  const aiInputTokens = delta.aiInputTokens ?? 0;
  const aiOutputTokens = delta.aiOutputTokens ?? 0;
  const estimatedAiCostUsd = delta.estimatedAiCostUsd ?? 0;
  const actorId =
    typeof delta.actorId === "string" && delta.actorId.trim() ? delta.actorId.trim().slice(0, 128) : null;

  const existing = await prisma.orgActivityDaily.findUnique({
    where: { organizationId_date: { organizationId, date } },
  });

  if (!existing) {
    const actors = actorId ? [actorId] : [];
    await prisma.orgActivityDaily.create({
      data: {
        organizationId,
        date,
        checksRun,
        certificateUploads,
        partsRegistered,
        apiCalls,
        wasActive: true,
        activeActorIds: JSON.stringify(actors),
        activeUserCount: actors.length,
        aiCalls,
        aiInputTokens,
        aiOutputTokens,
        estimatedAiCostUsd,
      },
    });
    return;
  }

  let actors = parseActorIds(existing.activeActorIds);
  if (actorId && !actors.includes(actorId)) {
    actors = [...actors, actorId].slice(0, 500);
  }

  await prisma.orgActivityDaily.update({
    where: { id: existing.id },
    data: {
      checksRun: { increment: checksRun },
      certificateUploads: { increment: certificateUploads },
      partsRegistered: { increment: partsRegistered },
      apiCalls: { increment: apiCalls },
      aiCalls: { increment: aiCalls },
      aiInputTokens: { increment: aiInputTokens },
      aiOutputTokens: { increment: aiOutputTokens },
      estimatedAiCostUsd: { increment: estimatedAiCostUsd },
      wasActive: true,
      activeActorIds: JSON.stringify(actors),
      activeUserCount: actors.length,
    },
  });
}

/** Record AI usage for an org check. Prefer token counts when present; otherwise flat local estimate. */
export async function bumpOrgAiUsage(
  organizationId: string,
  opts: { mode: string; tokens?: AiTokenUsage | null; actorId?: string | null },
  now = new Date()
) {
  const tokens = opts.tokens;
  if (tokens && (tokens.inputTokens > 0 || tokens.outputTokens > 0)) {
    await bumpOrgActivity(
      organizationId,
      {
        aiCalls: 1,
        aiInputTokens: tokens.inputTokens,
        aiOutputTokens: tokens.outputTokens,
        estimatedAiCostUsd: estimateAiCostUsd(tokens),
        actorId: opts.actorId,
      },
      now
    );
    return;
  }
  await bumpOrgActivity(
    organizationId,
    {
      aiCalls: 1,
      estimatedAiCostUsd: estimateLocalAiCallUsd(),
      actorId: opts.actorId,
    },
    now
  );
}

/** Public verify page — count only, no part numbers or personal data stored here. */
export async function bumpVerifyView(now = new Date()) {
  const date = utcDay(now);
  await prisma.siteActivityDaily.upsert({
    where: { date },
    create: { date, verifyViews: 1 },
    update: { verifyViews: { increment: 1 } },
  });
}

/**
 * Stalled: org older than 3 days with no activity in the last 7 days.
 * Day-0 orgs are never stalled; activity on any of the last 7 UTC days clears the flag.
 */
export function isStalled(opts: {
  createdAt: Date;
  lastActiveAt: Date | null;
  now?: Date;
}): boolean {
  const now = opts.now ?? new Date();
  const ageMs = now.getTime() - opts.createdAt.getTime();
  const threeDays = 3 * 24 * 60 * 60 * 1000;
  const sevenDays = 7 * 24 * 60 * 60 * 1000;
  if (ageMs < threeDays) return false;
  if (!opts.lastActiveAt) return true;
  return now.getTime() - opts.lastActiveAt.getTime() > sevenDays;
}

export type AdminUsageRow = {
  organizationId: string;
  name: string;
  plan: string;
  createdAt: string;
  lastActiveAt: string | null;
  activeDaysLast30: number;
  checks: number;
  uploads: number;
  apiCalls: number;
  partsRegistered: number;
  estimatedAiCostUsd: number;
  stalled: boolean;
};

export type AdminUsageSortKey =
  | "name"
  | "plan"
  | "createdAt"
  | "lastActiveAt"
  | "activeDaysLast30"
  | "checks"
  | "uploads"
  | "apiCalls"
  | "partsRegistered"
  | "estimatedAiCostUsd"
  | "stalled";

function daysAgoUtc(n: number, now = new Date()): Date {
  const d = utcDay(now);
  d.setUTCDate(d.getUTCDate() - n);
  return d;
}

/** Build the admin usage table from OrgActivityDaily rollups (scoped globally — admin only). */
export async function getAdminUsageRows(
  opts: { sort?: AdminUsageSortKey; dir?: "asc" | "desc"; now?: Date } = {}
): Promise<AdminUsageRow[]> {
  const now = opts.now ?? new Date();
  const from30 = daysAgoUtc(29, now);
  const orgs = await prisma.organization.findMany({
    select: {
      id: true,
      name: true,
      plan: true,
      subStatus: true,
      createdAt: true,
      active: true,
    },
    orderBy: { createdAt: "desc" },
  });
  const activity = await prisma.orgActivityDaily.findMany({
    where: { date: { gte: from30 } },
    select: {
      organizationId: true,
      date: true,
      checksRun: true,
      certificateUploads: true,
      partsRegistered: true,
      apiCalls: true,
      wasActive: true,
      estimatedAiCostUsd: true,
    },
  });

  const byOrg = new Map<
    string,
    {
      checks: number;
      uploads: number;
      apiCalls: number;
      partsRegistered: number;
      estimatedAiCostUsd: number;
      activeDays: number;
      lastActiveAt: Date | null;
    }
  >();

  for (const row of activity) {
    const cur = byOrg.get(row.organizationId) ?? {
      checks: 0,
      uploads: 0,
      apiCalls: 0,
      partsRegistered: 0,
      estimatedAiCostUsd: 0,
      activeDays: 0,
      lastActiveAt: null as Date | null,
    };
    cur.checks += row.checksRun;
    cur.uploads += row.certificateUploads;
    cur.apiCalls += row.apiCalls;
    cur.partsRegistered += row.partsRegistered;
    cur.estimatedAiCostUsd += row.estimatedAiCostUsd;
    if (row.wasActive || row.checksRun || row.certificateUploads || row.partsRegistered || row.apiCalls) {
      cur.activeDays += 1;
      if (!cur.lastActiveAt || row.date > cur.lastActiveAt) cur.lastActiveAt = row.date;
    }
    byOrg.set(row.organizationId, cur);
  }

  let rows: AdminUsageRow[] = orgs.map((o) => {
    const a = byOrg.get(o.id);
    const lastActiveAt = a?.lastActiveAt ?? null;
    return {
      organizationId: o.id,
      name: o.name,
      plan: effectivePlan(o),
      createdAt: o.createdAt.toISOString(),
      lastActiveAt: lastActiveAt ? lastActiveAt.toISOString() : null,
      activeDaysLast30: a?.activeDays ?? 0,
      checks: a?.checks ?? 0,
      uploads: a?.uploads ?? 0,
      apiCalls: a?.apiCalls ?? 0,
      partsRegistered: a?.partsRegistered ?? 0,
      estimatedAiCostUsd: Number((a?.estimatedAiCostUsd ?? 0).toFixed(4)),
      stalled: isStalled({ createdAt: o.createdAt, lastActiveAt, now }),
    };
  });

  const sort = opts.sort ?? "lastActiveAt";
  const dir = opts.dir === "asc" ? 1 : -1;
  rows = [...rows].sort((a, b) => {
    const av = a[sort];
    const bv = b[sort];
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    if (typeof av === "boolean" && typeof bv === "boolean") return (Number(av) - Number(bv)) * dir;
    if (typeof av === "number" && typeof bv === "number") return (av - bv) * dir;
    return String(av).localeCompare(String(bv)) * dir;
  });

  return rows;
}

export function usageRowsToCsv(rows: AdminUsageRow[]): string {
  const header = [
    "organizationId",
    "name",
    "plan",
    "createdAt",
    "lastActiveAt",
    "activeDaysLast30",
    "checks",
    "uploads",
    "apiCalls",
    "partsRegistered",
    "estimatedAiCostUsd",
    "stalled",
  ];
  const escape = (v: string | number | boolean | null) => {
    const s = v == null ? "" : String(v);
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const lines = [header.join(",")];
  for (const r of rows) {
    lines.push(
      [
        r.organizationId,
        r.name,
        r.plan,
        r.createdAt,
        r.lastActiveAt,
        r.activeDaysLast30,
        r.checks,
        r.uploads,
        r.apiCalls,
        r.partsRegistered,
        r.estimatedAiCostUsd,
        r.stalled,
      ]
        .map(escape)
        .join(",")
    );
  }
  return lines.join("\n") + "\n";
}
