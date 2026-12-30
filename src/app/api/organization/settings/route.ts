import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sessionOrgFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Browser-session only — org settings are not available via API key. */
export async function GET(req: Request) {
  const org = await sessionOrgFromRequest(req);
  if (!org) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const row = await prisma.organization.findUnique({
    where: { id: org.id },
    select: { id: true, ocrCorrectionConsent: true },
  });
  if (!row) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json({
    ocrCorrectionConsent: row.ocrCorrectionConsent,
  });
}

export async function PATCH(req: Request) {
  const org = await sessionOrgFromRequest(req);
  if (!org) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as {
    ocrCorrectionConsent?: unknown;
  } | null;
  if (!body || typeof body.ocrCorrectionConsent !== "boolean") {
    return NextResponse.json(
      { error: "ocrCorrectionConsent (boolean) is required" },
      { status: 400 }
    );
  }

  const updated = await prisma.organization.update({
    where: { id: org.id },
    data: { ocrCorrectionConsent: body.ocrCorrectionConsent },
    select: { ocrCorrectionConsent: true },
  });

  return NextResponse.json({
    ocrCorrectionConsent: updated.ocrCorrectionConsent,
  });
}
