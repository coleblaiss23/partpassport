import { describe, it, expect, vi, beforeEach } from "vitest";

const db = vi.hoisted(() => ({
  organization: { findMany: vi.fn() },
  orgActivityDaily: { findMany: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));

import { GET } from "./route";

beforeEach(() => {
  vi.clearAllMocks();
  process.env.ADMIN_TOKEN = "t".repeat(40);
  process.env.SESSION_SECRET = "s".repeat(40);
  db.organization.findMany.mockResolvedValue([]);
  db.orgActivityDaily.findMany.mockResolvedValue([]);
});

describe("GET /api/admin/usage", () => {
  it("requires admin", async () => {
    const res = await GET(new Request("http://localhost/api/admin/usage"));
    expect(res.status).toBe(401);
  });

  it("returns rows for admin token", async () => {
    db.organization.findMany.mockResolvedValue([
      {
        id: "org-a",
        name: "Alpha",
        plan: "STARTER",
        subStatus: null,
        createdAt: new Date("2026-10-01T00:00:00.000Z"),
        active: true,
      },
    ]);
    const res = await GET(
      new Request("http://localhost/api/admin/usage", {
        headers: { "x-admin-token": "t".repeat(40) },
      })
    );
    expect(res.status).toBe(200);
    const j = await res.json();
    expect(j.rows).toHaveLength(1);
    expect(j.rows[0].organizationId).toBe("org-a");
  });

  it("exports CSV for admin", async () => {
    db.organization.findMany.mockResolvedValue([
      {
        id: "org-a",
        name: "Alpha",
        plan: "STARTER",
        subStatus: null,
        createdAt: new Date("2026-10-01T00:00:00.000Z"),
        active: true,
      },
    ]);
    const res = await GET(
      new Request("http://localhost/api/admin/usage?format=csv", {
        headers: { "x-admin-token": "t".repeat(40) },
      })
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/text\/csv/);
    const text = await res.text();
    expect(text).toContain("organizationId,name,plan");
    expect(text).toContain("Alpha");
  });
});
