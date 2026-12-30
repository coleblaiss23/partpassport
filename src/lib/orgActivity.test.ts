import { describe, it, expect, vi, beforeEach } from "vitest";

const db = vi.hoisted(() => ({
  orgActivityDaily: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    findMany: vi.fn(),
  },
  siteActivityDaily: {
    upsert: vi.fn(),
  },
  organization: {
    findMany: vi.fn(),
  },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));

import {
  bumpOrgActivity,
  bumpVerifyView,
  getAdminUsageRows,
  isStalled,
  usageRowsToCsv,
  utcDay,
} from "./orgActivity";
import { estimateAiCostUsd } from "./aiCost";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("utcDay", () => {
  it("floors to UTC midnight", () => {
    const d = utcDay(new Date("2026-11-10T15:30:00.000Z"));
    expect(d.toISOString()).toBe("2026-11-10T00:00:00.000Z");
  });
});

describe("estimateAiCostUsd", () => {
  it("prices from token counts only", () => {
    expect(estimateAiCostUsd({ inputTokens: 1_000_000, outputTokens: 0 })).toBe(3);
    expect(estimateAiCostUsd({ inputTokens: 0, outputTokens: 1_000_000 })).toBe(15);
  });
});

describe("isStalled", () => {
  const now = new Date("2026-11-10T12:00:00.000Z");

  it("is false for orgs younger than 3 days", () => {
    expect(
      isStalled({
        createdAt: new Date("2026-11-09T12:00:00.000Z"),
        lastActiveAt: null,
        now,
      })
    ).toBe(false);
  });

  it("is true when older than 3 days with no activity", () => {
    expect(
      isStalled({
        createdAt: new Date("2026-11-01T12:00:00.000Z"),
        lastActiveAt: null,
        now,
      })
    ).toBe(true);
  });

  it("is true when last activity is older than 7 days", () => {
    expect(
      isStalled({
        createdAt: new Date("2026-10-01T12:00:00.000Z"),
        lastActiveAt: new Date("2026-11-01T00:00:00.000Z"),
        now,
      })
    ).toBe(true);
  });

  it("is false when active within 7 days", () => {
    expect(
      isStalled({
        createdAt: new Date("2026-10-01T12:00:00.000Z"),
        lastActiveAt: new Date("2026-11-08T00:00:00.000Z"),
        now,
      })
    ).toBe(false);
  });
});

describe("bumpOrgActivity", () => {
  it("creates a per-org per-day row on first bump", async () => {
    db.orgActivityDaily.findUnique.mockResolvedValue(null);
    db.orgActivityDaily.create.mockResolvedValue({});
    await bumpOrgActivity("org-a", { checksRun: 1 }, new Date("2026-11-10T18:00:00.000Z"));
    expect(db.orgActivityDaily.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organizationId: "org-a",
        date: utcDay(new Date("2026-11-10T18:00:00.000Z")),
        checksRun: 1,
        wasActive: true,
      }),
    });
  });

  it("increments the same org/day row", async () => {
    db.orgActivityDaily.findUnique.mockResolvedValue({
      id: "row1",
      activeActorIds: "[]",
    });
    db.orgActivityDaily.update.mockResolvedValue({});
    await bumpOrgActivity("org-a", { checksRun: 2, apiCalls: 1 });
    expect(db.orgActivityDaily.update).toHaveBeenCalledWith({
      where: { id: "row1" },
      data: expect.objectContaining({
        checksRun: { increment: 2 },
        apiCalls: { increment: 1 },
        wasActive: true,
      }),
    });
  });

  it("keeps org rollups isolated (different org ids)", async () => {
    db.orgActivityDaily.findUnique.mockResolvedValue(null);
    db.orgActivityDaily.create.mockResolvedValue({});
    await bumpOrgActivity("org-a", { checksRun: 1 });
    await bumpOrgActivity("org-b", { checksRun: 5 });
    const creates = db.orgActivityDaily.create.mock.calls.map((c: [{ data: { organizationId: string; checksRun: number } }]) => c[0].data);
    expect(creates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ organizationId: "org-a", checksRun: 1 }),
        expect.objectContaining({ organizationId: "org-b", checksRun: 5 }),
      ])
    );
  });
});

describe("bumpVerifyView", () => {
  it("increments site-wide count only", async () => {
    db.siteActivityDaily.upsert.mockResolvedValue({});
    await bumpVerifyView(new Date("2026-11-10T01:00:00.000Z"));
    expect(db.siteActivityDaily.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ verifyViews: 1 }),
        update: { verifyViews: { increment: 1 } },
      })
    );
  });
});

describe("getAdminUsageRows", () => {
  const now = new Date("2026-11-10T12:00:00.000Z");

  it("aggregates last-30-day rollups per org and flags stalled", async () => {
    db.organization.findMany.mockResolvedValue([
      {
        id: "org-a",
        name: "Alpha",
        plan: "STARTER",
        subStatus: null,
        createdAt: new Date("2026-10-01T00:00:00.000Z"),
        active: true,
      },
      {
        id: "org-b",
        name: "Beta",
        plan: "PROFESSIONAL",
        subStatus: null,
        createdAt: new Date("2026-11-09T00:00:00.000Z"),
        active: true,
      },
    ]);
    db.orgActivityDaily.findMany.mockResolvedValue([
      {
        organizationId: "org-a",
        date: new Date("2026-10-20T00:00:00.000Z"),
        checksRun: 3,
        certificateUploads: 1,
        partsRegistered: 2,
        apiCalls: 4,
        wasActive: true,
        estimatedAiCostUsd: 0.01,
      },
    ]);

    const rows = await getAdminUsageRows({ now, sort: "name", dir: "asc" });
    expect(rows).toHaveLength(2);
    const alpha = rows.find((r) => r.organizationId === "org-a")!;
    const beta = rows.find((r) => r.organizationId === "org-b")!;
    expect(alpha.checks).toBe(3);
    expect(alpha.uploads).toBe(1);
    expect(alpha.apiCalls).toBe(4);
    expect(alpha.stalled).toBe(true); // last active Oct 20, now Nov 10
    expect(beta.stalled).toBe(false); // younger than 3 days
    expect(beta.checks).toBe(0);
  });

  it("does not leak one org's numbers into another", async () => {
    db.organization.findMany.mockResolvedValue([
      { id: "org-a", name: "A", plan: "STARTER", subStatus: null, createdAt: new Date("2026-01-01"), active: true },
      { id: "org-b", name: "B", plan: "STARTER", subStatus: null, createdAt: new Date("2026-01-01"), active: true },
    ]);
    db.orgActivityDaily.findMany.mockResolvedValue([
      {
        organizationId: "org-a",
        date: new Date("2026-11-09T00:00:00.000Z"),
        checksRun: 99,
        certificateUploads: 0,
        partsRegistered: 0,
        apiCalls: 0,
        wasActive: true,
        estimatedAiCostUsd: 1.5,
      },
    ]);
    const rows = await getAdminUsageRows({ now });
    expect(rows.find((r) => r.organizationId === "org-b")!.checks).toBe(0);
    expect(rows.find((r) => r.organizationId === "org-a")!.checks).toBe(99);
  });
});

describe("usageRowsToCsv", () => {
  it("exports header and escaped values without document content", () => {
    const csv = usageRowsToCsv([
      {
        organizationId: "o1",
        name: 'Shop "A"',
        plan: "STARTER",
        createdAt: "2026-01-01T00:00:00.000Z",
        lastActiveAt: null,
        activeDaysLast30: 0,
        checks: 1,
        uploads: 0,
        apiCalls: 0,
        partsRegistered: 0,
        estimatedAiCostUsd: 0,
        stalled: true,
      },
    ]);
    expect(csv).toContain("organizationId,name,plan");
    expect(csv).toContain('"Shop ""A"""');
    expect(csv).not.toMatch(/pdf|certificate contents|base64/i);
  });
});
