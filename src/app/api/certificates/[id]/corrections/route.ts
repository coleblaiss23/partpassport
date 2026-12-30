import { NextResponse } from "next/server";
import { sessionOrgFromRequest } from "@/lib/auth";
import { applyCertificateCorrections } from "@/lib/ocrCorrections";

export const dynamic = "force-dynamic";

/**
 * Apply field corrections to an unsigned CertificateCheck before part recording.
 * Does not modify PartEvent / hash-chain data.
 */
export async function POST(
  req: Request,
  props: { params: Promise<{ id: string }> }
) {
  const org = await sessionOrgFromRequest(req);
  if (!org) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await props.params;
  const body = (await req.json().catch(() => null)) as {
    corrections?: { fieldName?: unknown; correctedValue?: unknown }[];
    documentType?: unknown;
  } | null;

  if (!body || !Array.isArray(body.corrections)) {
    return NextResponse.json({ error: "corrections array required" }, { status: 400 });
  }

  const corrections = body.corrections
    .filter((c) => c && typeof c.fieldName === "string")
    .map((c) => ({
      fieldName: String(c.fieldName),
      correctedValue:
        c.correctedValue == null
          ? null
          : typeof c.correctedValue === "string"
            ? c.correctedValue
            : String(c.correctedValue),
    }));

  const result = await applyCertificateCorrections({
    organizationId: org.id,
    checkId: id,
    corrections,
    documentType: typeof body.documentType === "string" ? body.documentType : undefined,
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    extracted: result.extracted,
    changedFields: result.changedFields,
    correctionsSaved: result.correctionsSaved,
    consent: result.consent,
  });
}
