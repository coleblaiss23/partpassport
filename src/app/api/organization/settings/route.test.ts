import { describe, it, expect, vi, beforeEach } from "vitest";

const db = vi.hoisted(() => ({
  organization: { findUnique: vi.fn(), update: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));

const sessionOrg = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth")>("@/lib/auth");
  return { ...actual, sessionOrgFromRequest: sessionOrg };
});

import { GET, PATCH } from "./route";

beforeEach(() => {
  vi.clearAllMocks();
  sessionOrg.mockResolvedValue({ id: "org-a", active: true });
});

describe("organization settings", () => {
  it("defaults ocrCorrectionConsent to false when reading", async () => {
    db.organization.findUnique.mockResolvedValue({ id: "org-a", ocrCorrectionConsent: false });
    const res = await GET(new Request("http://localhost/api/organization/settings"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ocrCorrectionConsent: false });
  });

  it("requires session (not anonymous)", async () => {
    sessionOrg.mockResolvedValue(null);
    expect((await GET(new Request("http://localhost/api/organization/settings"))).status).toBe(401);
  });

  it("updates consent for the caller's org only", async () => {
    db.organization.update.mockResolvedValue({ ocrCorrectionConsent: true });
    const res = await PATCH(
      new Request("http://localhost/api/organization/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json", origin: "http://localhost" },
        body: JSON.stringify({ ocrCorrectionConsent: true }),
      })
    );
    expect(res.status).toBe(200);
    expect(db.organization.update).toHaveBeenCalledWith({
      where: { id: "org-a" },
      data: { ocrCorrectionConsent: true },
      select: { ocrCorrectionConsent: true },
    });
  });
});
