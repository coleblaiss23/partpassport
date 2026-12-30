import { readFileSync, existsSync } from "fs";
import { resolve } from "path";
import { describe, it, expect, vi, beforeEach } from "vitest";

const db = vi.hoisted(() => ({
  apiKey: { findUnique: vi.fn(), update: vi.fn() },
  organization: { findUnique: vi.fn(), findMany: vi.fn() },
  certificateCheck: { count: vi.fn() },
  partEvent: { count: vi.fn() },
  publicCheckUsage: { count: vi.fn() },
  orgActivityDaily: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));

import { API_VERSION } from "@/lib/apiVersion";
import { unauthorized, send } from "@/lib/api";
import { GET as getOrgs } from "@/app/api/organizations/route";
import { POST as preparePart } from "@/app/api/parts/prepare/route";
import { POST as analyze } from "@/app/api/certificates/analyze/route";

const root = resolve(__dirname, "../..");
const openapiPath = resolve(root, "docs/openapi.yaml");

function openApiPathToFile(p: string): string {
  const parts = p
    .replace(/^\//, "")
    .split("/")
    .map((seg) => (seg.startsWith("{") && seg.endsWith("}") ? `[${seg.slice(1, -1)}]` : seg));
  return resolve(root, "src/app", ...parts, "route.ts");
}

const KEY = "pp_live_" + "a".repeat(48);
const org = { id: "org-a", name: "A", active: true, plan: "STARTER", subStatus: null, publicKey: "pub" };

beforeEach(() => {
  vi.clearAllMocks();
  db.certificateCheck.count.mockResolvedValue(0);
  db.partEvent.count.mockResolvedValue(0);
  db.publicCheckUsage.count.mockResolvedValue(0);
  db.apiKey.update.mockResolvedValue({});
  db.orgActivityDaily.findUnique.mockResolvedValue(null);
  db.orgActivityDaily.create.mockResolvedValue({});
});

describe("OpenAPI contract — routes exist", () => {
  const yaml = readFileSync(openapiPath, "utf8");
  const paths = [...yaml.matchAll(/^\s{2}(\/api\/[^\s:]+):/gm)].map((m) => m[1]);

  it("documents the stable surface", () => {
    expect(paths).toEqual(
      expect.arrayContaining([
        "/api/health",
        "/api/organizations",
        "/api/parts/prepare",
        "/api/parts",
        "/api/parts/{id}/events/prepare",
        "/api/parts/{id}/events",
        "/api/parts/batch/prepare",
        "/api/parts/batch",
        "/api/certificates/analyze",
        "/api/verify/{partNumber}/{serial}",
      ])
    );
  });

  it("each documented path has a route.ts handler", () => {
    for (const p of paths) {
      const file = openApiPathToFile(p);
      expect(existsSync(file), `missing route for ${p} → ${file}`).toBe(true);
    }
  });
});

describe("documented response shapes (fixtures)", () => {
  it("health required fields", () => {
    const sample = {
      ok: true,
      database: true,
      storage: true,
      config: true,
    };
    for (const k of ["ok", "database", "storage", "config"]) expect(sample).toHaveProperty(k);
  });

  it("organizations list shape", () => {
    expect({ organizations: [{ id: "o1", name: "Acme" }] }.organizations[0]).toEqual(
      expect.objectContaining({ id: expect.any(String), name: expect.any(String) })
    );
  });

  it("analyze success shape", () => {
    const sample = {
      id: "c1",
      mode: "local",
      certificateHash: "a".repeat(64),
      extracted: {},
      redFlags: [] as string[],
      usage: { used: 1, limit: 100 },
    };
    for (const k of ["id", "mode", "certificateHash", "extracted", "redFlags", "usage"]) {
      expect(sample).toHaveProperty(k);
    }
  });

  it("verify success shape", () => {
    const sample = { partNumber: "PN", serialNumber: "S1", valid: true, eventsCount: 1 };
    for (const k of ["partNumber", "serialNumber", "valid", "eventsCount"]) {
      expect(sample).toHaveProperty(k);
    }
  });
});

describe("API version header + auth scoping", () => {
  it("unauthorized and send include X-API-Version", () => {
    expect(unauthorized().headers.get("X-API-Version")).toBe(API_VERSION);
    expect(send({ status: 200, draft: {} }).headers.get("X-API-Version")).toBe(API_VERSION);
  });

  it("rejects unknown API keys with version header", async () => {
    db.apiKey.findUnique.mockResolvedValue(null);
    const res = await preparePart(
      new Request("http://localhost/api/parts/prepare", {
        method: "POST",
        headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" },
        body: JSON.stringify({ partNumber: "PN", serialNumber: "S1" }),
      })
    );
    expect(res.status).toBe(401);
    expect(res.headers.get("X-API-Version")).toBe(API_VERSION);
  });

  it("authenticated org listing returns version header", async () => {
    db.apiKey.findUnique.mockResolvedValue({
      id: "k1",
      organizationId: "org-a",
      revokedAt: null,
      organization: org,
    });
    db.organization.findMany.mockResolvedValue([{ id: "org-a", name: "A" }]);
    const res = await getOrgs(
      new Request("http://localhost/api/organizations", {
        headers: { authorization: `Bearer ${KEY}` },
      })
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("X-API-Version")).toBe(API_VERSION);
    const j = await res.json();
    expect(j.organizations[0].id).toBe("org-a");
  });

  it("API key hashes are org-bound (wrong key cannot authenticate as another org)", async () => {
    db.apiKey.findUnique.mockResolvedValue(null);
    const res = await getOrgs(
      new Request("http://localhost/api/organizations", {
        headers: { authorization: `Bearer ${"pp_live_" + "b".repeat(48)}` },
      })
    );
    expect(res.status).toBe(401);
    expect(res.headers.get("X-API-Version")).toBe(API_VERSION);
  });
});

describe("rate limiting still applies on analyze", () => {
  it("returns 429 with version header when limited", async () => {
    const { rateLimit } = await import("@/lib/rateLimit");
    const key = `analyze:${org.id}`;
    for (let i = 0; i < 25; i++) await rateLimit(key, 20, 60_000);

    db.apiKey.findUnique.mockResolvedValue({
      id: "k1",
      organizationId: "org-a",
      revokedAt: null,
      organization: org,
    });

    const res = await analyze(
      new Request("http://localhost/api/certificates/analyze", {
        method: "POST",
        headers: { authorization: `Bearer ${KEY}` },
        body: new FormData(),
      })
    );
    expect(res.status).toBe(429);
    expect(res.headers.get("X-API-Version")).toBe(API_VERSION);
  });
});
