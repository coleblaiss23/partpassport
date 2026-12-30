import { prisma } from "@/lib/prisma";

/** Editable certificate fields shown in the review step (before any signed part event). */
export const REVIEWABLE_FIELDS = [
  "trackingNumber",
  "organization",
  "description",
  "partNumber",
  "eligibility",
  "quantity",
  "serial",
  "status",
  "remarks",
  "approvalNumber",
  "date",
] as const;

export type ReviewableField = (typeof REVIEWABLE_FIELDS)[number];

export function isReviewableField(name: string): name is ReviewableField {
  return (REVIEWABLE_FIELDS as readonly string[]).includes(name);
}

/** Empty / missing extracted values need human review. */
export function fieldNeedsReview(value: unknown): boolean {
  if (value == null) return true;
  if (typeof value === "string" && value.trim() === "") return true;
  return false;
}

/** Heuristic confidence when the model does not return scores (0–1). */
export function heuristicConfidence(value: unknown): number {
  return fieldNeedsReview(value) ? 0.2 : 0.85;
}

export function stringifyFieldValue(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === "boolean") return value ? "true" : "false";
  const s = String(value);
  return s.length > 2000 ? s.slice(0, 2000) : s;
}

export type FieldCorrectionInput = {
  fieldName: string;
  correctedValue: string | null;
};

/**
 * Apply corrections to a CertificateCheck row (unsigned analysis record).
 * When org.ocrCorrectionConsent is true, also insert OcrCorrection rows for changed fields.
 * Never touches PartEvent / signed history.
 */
export async function applyCertificateCorrections(opts: {
  organizationId: string;
  checkId: string;
  corrections: FieldCorrectionInput[];
  documentType?: string;
}) {
  const org = await prisma.organization.findUnique({
    where: { id: opts.organizationId },
    select: { id: true, ocrCorrectionConsent: true },
  });
  if (!org) return { error: "Organization not found", status: 404 as const };

  const check = await prisma.certificateCheck.findFirst({
    where: { id: opts.checkId, organizationId: opts.organizationId },
  });
  if (!check) return { error: "Certificate check not found", status: 404 as const };

  let extracted: Record<string, unknown>;
  try {
    extracted = JSON.parse(check.extracted) as Record<string, unknown>;
  } catch {
    return { error: "Stored extract is invalid", status: 500 as const };
  }

  const documentType = (opts.documentType ?? "certificate").slice(0, 64);
  const readerModel = typeof extracted._mode === "string" ? extracted._mode.slice(0, 64) : null;
  const changed: { fieldName: string; originalValue: string | null; correctedValue: string | null; originalConfidence: number }[] = [];

  for (const c of opts.corrections) {
    if (!isReviewableField(c.fieldName)) continue;
    const originalRaw = extracted[c.fieldName];
    const originalValue = stringifyFieldValue(originalRaw);
    const correctedValue =
      c.correctedValue == null ? null : stringifyFieldValue(c.correctedValue);
    const same =
      (originalValue ?? "").trim() === (correctedValue ?? "").trim() ||
      (originalRaw == null && (correctedValue == null || correctedValue === ""));
    if (same) continue;
    extracted[c.fieldName] = correctedValue;
    changed.push({
      fieldName: c.fieldName,
      originalValue,
      correctedValue,
      originalConfidence: heuristicConfidence(originalRaw),
    });
  }

  await prisma.certificateCheck.update({
    where: { id: check.id },
    data: { extracted: JSON.stringify(extracted) },
  });

  let correctionsSaved = 0;
  if (org.ocrCorrectionConsent && changed.length > 0) {
    await prisma.ocrCorrection.createMany({
      data: changed.map((c) => ({
        organizationId: org.id,
        documentType,
        fieldName: c.fieldName,
        originalValue: c.originalValue,
        correctedValue: c.correctedValue,
        originalConfidence: c.originalConfidence,
        readerModel,
        documentSha256: check.sha256,
      })),
    });
    correctionsSaved = changed.length;
  }

  return {
    status: 200 as const,
    extracted,
    changedFields: changed.map((c) => c.fieldName),
    correctionsSaved,
    consent: org.ocrCorrectionConsent,
  };
}

export type FieldAccuracyRow = {
  fieldName: string;
  correctionCount: number;
};

/** Last-30-day correction counts per field, opt-in orgs only. */
export async function getFieldAccuracySummary(now = new Date()): Promise<FieldAccuracyRow[]> {
  const from = new Date(now);
  from.setUTCDate(from.getUTCDate() - 30);
  const rows = await prisma.ocrCorrection.groupBy({
    by: ["fieldName"],
    where: { createdAt: { gte: from } },
    _count: { _all: true },
  });
  return rows
    .map((r) => ({
      fieldName: r.fieldName,
      correctionCount: r._count._all,
    }))
    .sort((a, b) => b.correctionCount - a.correctionCount);
}

export type CorrectionExportRow = {
  id: string;
  documentType: string;
  fieldName: string;
  originalValue: string | null;
  correctedValue: string | null;
  originalConfidence: number | null;
  readerModel: string | null;
  documentSha256: string;
  createdAt: string;
  organizationId?: string;
};

export async function listCorrectionsForExport(opts: {
  withOrg?: boolean;
  limit?: number;
}): Promise<CorrectionExportRow[]> {
  const rows = await prisma.ocrCorrection.findMany({
    orderBy: { createdAt: "desc" },
    take: Math.min(opts.limit ?? 50_000, 100_000),
    select: {
      id: true,
      organizationId: true,
      documentType: true,
      fieldName: true,
      originalValue: true,
      correctedValue: true,
      originalConfidence: true,
      readerModel: true,
      documentSha256: true,
      createdAt: true,
    },
  });
  return rows.map((r) => {
    const base: CorrectionExportRow = {
      id: r.id,
      documentType: r.documentType,
      fieldName: r.fieldName,
      originalValue: r.originalValue,
      correctedValue: r.correctedValue,
      originalConfidence: r.originalConfidence,
      readerModel: r.readerModel,
      documentSha256: r.documentSha256,
      createdAt: r.createdAt.toISOString(),
    };
    if (opts.withOrg) base.organizationId = r.organizationId;
    return base;
  });
}
