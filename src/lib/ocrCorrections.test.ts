import { describe, it, expect, vi, beforeEach } from "vitest";

const db = vi.hoisted(() => ({
  organization: { findUnique: vi.fn(), update: vi.fn() },
  certificateCheck: { findFirst: vi.fn(), update: vi.fn() },
  ocrCorrection: { createMany: vi.fn(), groupBy: vi.fn(), findMany: vi.fn() },
  partEvent: { findFirst: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));

import {
  applyCertificateCorrections,
  fieldNeedsReview,
  heuristicConfidence,
  listCorrectionsForExport,
} from "./ocrCorrections";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("fieldNeedsReview / heuristicConfidence", () => {
  it("marks empty values as needing review", () => {
    expect(fieldNeedsReview(null)).toBe(true);
    expect(fieldNeedsReview("")).toBe(true);
    expect(fieldNeedsReview("PN-1")).toBe(false);
    expect(heuristicConfidence(null)).toBeLessThan(0.5);
    expect(heuristicConfidence("PN-1")).toBeGreaterThan(0.5);
  });
});

describe("applyCertificateCorrections", () => {
  const check = {
    id: "chk1",
    organizationId: "org-a",
    sha256: "a".repeat(64),
    extracted: JSON.stringify({ partNumber: "WRONG", serial: "S1", _mode: "local" }),
  };

  it("defaults consent off and still updates the org check without writing OcrCorrection", async () => {
    db.organization.findUnique.mockResolvedValue({ id: "org-a", ocrCorrectionConsent: false });
    db.certificateCheck.findFirst.mockResolvedValue(check);
    db.certificateCheck.update.mockResolvedValue({});
    const res = await applyCertificateCorrections({
      organizationId: "org-a",
      checkId: "chk1",
      corrections: [{ fieldName: "partNumber", correctedValue: "RIGHT" }],
    });
    expect(res).toMatchObject({ status: 200, correctionsSaved: 0, consent: false });
    expect(db.certificateCheck.update).toHaveBeenCalled();
    expect(db.ocrCorrection.createMany).not.toHaveBeenCalled();
    const stored = JSON.parse(db.certificateCheck.update.mock.calls[0][0].data.extracted);
    expect(stored.partNumber).toBe("RIGHT");
  });

  it("writes OcrCorrection rows when consent is on", async () => {
    db.organization.findUnique.mockResolvedValue({ id: "org-a", ocrCorrectionConsent: true });
    db.certificateCheck.findFirst.mockResolvedValue(check);
    db.certificateCheck.update.mockResolvedValue({});
    db.ocrCorrection.createMany.mockResolvedValue({ count: 1 });
    const res = await applyCertificateCorrections({
      organizationId: "org-a",
      checkId: "chk1",
      corrections: [{ fieldName: "partNumber", correctedValue: "RIGHT" }],
    });
    expect(res).toMatchObject({ status: 200, correctionsSaved: 1, consent: true });
    expect(db.ocrCorrection.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          organizationId: "org-a",
          fieldName: "partNumber",
          originalValue: "WRONG",
          correctedValue: "RIGHT",
          documentSha256: "a".repeat(64),
          readerModel: "local",
        }),
      ],
    });
  });

  it("rejects another org's check id (org isolation)", async () => {
    db.organization.findUnique.mockResolvedValue({ id: "org-b", ocrCorrectionConsent: true });
    db.certificateCheck.findFirst.mockResolvedValue(null);
    const res = await applyCertificateCorrections({
      organizationId: "org-b",
      checkId: "chk1",
      corrections: [{ fieldName: "partNumber", correctedValue: "X" }],
    });
    expect(res).toMatchObject({ status: 404 });
    expect(db.certificateCheck.update).not.toHaveBeenCalled();
    expect(db.ocrCorrection.createMany).not.toHaveBeenCalled();
  });

  it("never touches part events / signed history", async () => {
    db.organization.findUnique.mockResolvedValue({ id: "org-a", ocrCorrectionConsent: true });
    db.certificateCheck.findFirst.mockResolvedValue(check);
    db.certificateCheck.update.mockResolvedValue({});
    db.ocrCorrection.createMany.mockResolvedValue({ count: 1 });
    await applyCertificateCorrections({
      organizationId: "org-a",
      checkId: "chk1",
      corrections: [{ fieldName: "serial", correctedValue: "S2" }],
    });
    expect(db.partEvent.findFirst).not.toHaveBeenCalled();
  });
});

describe("listCorrectionsForExport", () => {
  it("omits organizationId unless withOrg", async () => {
    db.ocrCorrection.findMany.mockResolvedValue([
      {
        id: "c1",
        organizationId: "org-secret",
        documentType: "certificate",
        fieldName: "partNumber",
        originalValue: "A",
        correctedValue: "B",
        originalConfidence: 0.2,
        readerModel: "local",
        documentSha256: "deadbeef",
        createdAt: new Date("2026-11-01T00:00:00.000Z"),
      },
    ]);
    const without = await listCorrectionsForExport({});
    expect(without[0].organizationId).toBeUndefined();
    expect(without[0]).not.toHaveProperty("pdf");
    const withOrg = await listCorrectionsForExport({ withOrg: true });
    expect(withOrg[0].organizationId).toBe("org-secret");
  });
});
