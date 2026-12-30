import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const db = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/billing", () => ({ stripeCheckoutConfigured: () => true }));
vi.mock("@/lib/storage", () => ({ storageReady: () => true }));
vi.mock("@/lib/email", () => ({ emailConfigured: () => false }));

import { GET } from "./route";

const prev = { ...process.env };

beforeEach(() => {
  vi.clearAllMocks();
  process.env.SESSION_SECRET = "s".repeat(40);
  process.env.ADMIN_TOKEN = "t".repeat(40);
  process.env.DATABASE_URL = "postgresql://example";
  process.env.SENTRY_DSN = "";
  db.$queryRaw.mockResolvedValue([{ "?column?": 1 }]);
});

afterEach(() => {
  process.env = { ...prev };
});

describe("GET /api/health", () => {
  it("reports healthy booleans without leaking secrets", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const j = await res.json();
    expect(j).toMatchObject({
      ok: true,
      database: true,
      storage: true,
      config: true,
      db: true,
    });
    const blob = JSON.stringify(j);
    expect(blob).not.toContain("postgresql://");
    expect(blob).not.toContain(process.env.SESSION_SECRET!);
    expect(blob).not.toContain(process.env.ADMIN_TOKEN!);
  });

  it("returns 503 when database is unreachable", async () => {
    db.$queryRaw.mockRejectedValue(new Error("connection refused"));
    const res = await GET();
    expect(res.status).toBe(503);
    const j = await res.json();
    expect(j.ok).toBe(false);
    expect(j.database).toBe(false);
    expect(JSON.stringify(j)).not.toMatch(/connection refused|password|secret/i);
  });

  it("returns 503 when required config is missing", async () => {
    process.env.SESSION_SECRET = "short";
    const res = await GET();
    expect(res.status).toBe(503);
    const j = await res.json();
    expect(j.config).toBe(false);
    expect(j.ok).toBe(false);
  });
});
