import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const db = vi.hoisted(() => ({
  publicCheckUsage: { create: vi.fn(), count: vi.fn() },
  certificateCheck: { create: vi.fn(), count: vi.fn() },
  safetyFlag: { findMany: vi.fn() },
}));

vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/extract", () => ({
  AiNotConfigured: class AiNotConfigured extends Error {},
  extractCert: vi.fn(async () => ({
    data: {
      partNumber: "PN-1",
      serial: "SN-1",
      organization: "Acme RS",
      redFlags: [] as string[],
    },
    mode: "mock",
  })),
  localFlags: vi.fn(() => [] as string[]),
}));
vi.mock("@/lib/turnstile", () => ({
  verifyTurnstile: vi.fn(async () => ({ ok: true as const })),
}));
vi.mock("@/lib/email", () => ({
  sendEmail: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/lib/rateLimit", async () => {
  const actual = await vi.importActual<typeof import("@/lib/rateLimit")>("@/lib/rateLimit");
  return {
    ...actual,
    rateLimit: vi.fn(async () => true),
    clientIp: () => "1.2.3.4",
  };
});

import { POST } from "./route";
import { extractCert } from "@/lib/extract";
import { rateLimit } from "@/lib/rateLimit";
import { sendEmail } from "@/lib/email";
import { DISCLAIMER_STANDARD } from "@/lib/disclaimer";

function pdfRequest(extra: Record<string, string> = {}) {
  const fd = new FormData();
  const bytes = new Uint8Array([0x25, 0x50, 0x44, 0x46]); // %PDF
  fd.append("file", new File([bytes], "cert.pdf", { type: "application/pdf" }));
  for (const [k, v] of Object.entries(extra)) fd.append(k, v);
  return new Request("http://localhost/api/public-check", { method: "POST", body: fd });
}

describe("POST /api/public-check", () => {
  const envKeys = [
    "PUBLIC_CHECK_ENABLED",
    "AI_DAILY_CAP",
    "PUBLIC_CHECK_GLOBAL_DAILY",
    "DISABLE_RATE_LIMIT",
  ] as const;
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    vi.clearAllMocks();
    for (const k of envKeys) saved[k] = process.env[k];
    process.env.PUBLIC_CHECK_ENABLED = "1";
    process.env.AI_DAILY_CAP = "500";
    process.env.DISABLE_RATE_LIMIT = "1";
    db.publicCheckUsage.count.mockResolvedValue(0);
    db.certificateCheck.count.mockResolvedValue(0);
    db.publicCheckUsage.create.mockResolvedValue({ id: "u1" });
    db.safetyFlag.findMany.mockResolvedValue([]);
    vi.mocked(rateLimit).mockResolvedValue(true);
  });

  afterEach(() => {
    for (const k of envKeys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });

  it("respects kill switch PUBLIC_CHECK_ENABLED", async () => {
    process.env.PUBLIC_CHECK_ENABLED = "0";
    const res = await POST(pdfRequest());
    expect(res.status).toBe(503);
    expect(db.publicCheckUsage.create).not.toHaveBeenCalled();
    expect(extractCert).not.toHaveBeenCalled();
  });

  it("returns 429 when rate limiter denies", async () => {
    process.env.DISABLE_RATE_LIMIT = "0";
    vi.mocked(rateLimit).mockResolvedValueOnce(false);
    const res = await POST(pdfRequest());
    expect(res.status).toBe(429);
    const j = await res.json();
    expect(j.requestAccessUrl).toBe("/request-access");
    expect(extractCert).not.toHaveBeenCalled();
  });

  it("requires email consent when email is provided", async () => {
    const res = await POST(pdfRequest({ email: "buyer@example.com" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/consent/i);
    expect(db.publicCheckUsage.create).not.toHaveBeenCalled();
  });

  it("does not persist PDF or CertificateCheck; stores anonymous usage only", async () => {
    const res = await POST(pdfRequest());
    expect(res.status).toBe(200);
    const j = await res.json();
    expect(j.retained).toEqual({ pdf: false, extract: false, email: false });
    expect(j.disclaimer).toBe(DISCLAIMER_STANDARD);
    expect(j.certificateHash).toMatch(/^[a-f0-9]{64}$/);
    expect(db.certificateCheck.create).not.toHaveBeenCalled();
    expect(db.publicCheckUsage.create).toHaveBeenCalledWith({
      data: { email: null, emailConsentAt: null },
    });
  });

  it("stores email only with consent and sends report", async () => {
    const res = await POST(
      pdfRequest({ email: "buyer@example.com", emailConsent: "true" })
    );
    expect(res.status).toBe(200);
    const j = await res.json();
    expect(j.retained.email).toBe(true);
    expect(db.publicCheckUsage.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ email: "buyer@example.com" }),
      })
    );
    expect(sendEmail).toHaveBeenCalled();
  });

  it("rejects non-PDF", async () => {
    const fd = new FormData();
    fd.append("file", new File([new Uint8Array([1, 2, 3])], "x.txt", { type: "text/plain" }));
    const res = await POST(
      new Request("http://localhost/api/public-check", { method: "POST", body: fd })
    );
    expect(res.status).toBe(415);
  });
});
