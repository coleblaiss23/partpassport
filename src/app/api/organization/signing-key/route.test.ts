import { describe, it, expect, vi, beforeEach } from "vitest";
import { generateKeypair } from "@/lib/signing";

const db = vi.hoisted(() => ({
  organization: { findUnique: vi.fn(), update: vi.fn() },
  partEvent: { count: vi.fn() },
  auditLog: { create: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/rateLimit", () => ({
  clientIp: () => "127.0.0.1",
  rateLimit: vi.fn(async () => true),
}));

import { makeSession, SESSION_COOKIE } from "@/lib/session";
import { POST } from "./route";

const org = {
  id: "org_setup",
  name: "Setup Co",
  active: true,
  plan: "STARTER",
  publicKey: "old",
  signingKeyConfirmedAt: null,
};

function call(body: unknown, opts: { cookie?: boolean; origin?: boolean } = {}) {
  process.env.SESSION_SECRET = "s".repeat(48);
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (opts.origin !== false) {
    headers.origin = "http://localhost";
    headers.host = "localhost";
  }
  if (opts.cookie !== false) {
    const token = makeSession(org.id);
    headers.cookie = `${SESSION_COOKIE}=${encodeURIComponent(token)}`;
  }
  return new Request("http://localhost/api/organization/signing-key", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  process.env.SESSION_SECRET = "s".repeat(48);
  db.organization.findUnique.mockResolvedValue(org);
  db.partEvent.count.mockResolvedValue(0);
  db.organization.update.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
    id: org.id,
    name: org.name,
    publicKey: data.publicKey,
    signingKeyConfirmedAt: data.signingKeyConfirmedAt,
    keyVersion: 2,
  }));
  db.auditLog.create.mockResolvedValue({});
});

describe("POST /api/organization/signing-key", () => {
  it("requires session auth and same-origin", async () => {
    expect((await POST(call({ publicKey: "x" }, { cookie: false }))).status).toBe(401);
    expect((await POST(call({ publicKey: "x" }, { origin: false }))).status).toBe(401);
  });

  it("rejects non-Ed25519 keys", async () => {
    const res = await POST(call({ publicKey: "-----BEGIN PUBLIC KEY-----\nnot-a-key\n-----END PUBLIC KEY-----" }));
    expect(res.status).toBe(400);
  });

  it("rejects when custody events already exist", async () => {
    db.partEvent.count.mockResolvedValue(3);
    const { publicKey } = generateKeypair();
    const res = await POST(call({ publicKey }));
    expect(res.status).toBe(409);
    expect(db.organization.update).not.toHaveBeenCalled();
  });

  it("writes the public key, confirms signing, and audits", async () => {
    const { publicKey } = generateKeypair();
    const res = await POST(call({ publicKey }));
    expect(res.status).toBe(200);
    expect(db.organization.update).toHaveBeenCalled();
    expect(db.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: "SIGNING_KEY_SET" }),
      })
    );
    const j = await res.json();
    expect(j.organization.publicKey).toBe(publicKey.trim());
    expect(db.organization.update.mock.calls[0][0].data.publicKey).toBe(publicKey.trim());
  });
});
