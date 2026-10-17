import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sessionOrgFromRequest } from "@/lib/auth";
import { readJson, unauthorized } from "@/lib/api";
import { isEd25519PublicKeyPem } from "@/lib/ed25519Pem";
import { clientIp, rateLimit } from "@/lib/rateLimit";

/**
 * Sets the org's Ed25519 public key from a browser-generated keypair.
 * Allowed only when the org has zero PartEvent rows (so existing signed history stays valid).
 * Private key never leaves the browser.
 */
export async function POST(request: Request) {
  if (!(await rateLimit(`signing-key:${clientIp(request)}`, 10, 60_000))) {
    return NextResponse.json({ error: "Too many attempts. Wait a minute." }, { status: 429 });
  }

  const org = await sessionOrgFromRequest(request);
  if (!org) return unauthorized();

  const body = await readJson(request);
  const publicKey = typeof body?.publicKey === "string" ? body.publicKey.trim() : "";
  if (!isEd25519PublicKeyPem(publicKey)) {
    return NextResponse.json(
      { error: "publicKey must be a valid Ed25519 PEM (SPKI PUBLIC KEY)" },
      { status: 400 }
    );
  }

  const eventCount = await prisma.partEvent.count({ where: { organizationId: org.id } });
  if (eventCount > 0) {
    return NextResponse.json(
      {
        error:
          "Signing keys cannot be changed after custody events exist. Contact support for key rotation.",
      },
      { status: 409 }
    );
  }

  const updated = await prisma.organization.update({
    where: { id: org.id },
    data: {
      publicKey,
      signingKeyConfirmedAt: new Date(),
      keyVersion: { increment: 1 },
    },
    select: { id: true, name: true, publicKey: true, signingKeyConfirmedAt: true, keyVersion: true },
  });

  await prisma.auditLog.create({
    data: {
      organizationId: org.id,
      action: "SIGNING_KEY_SET",
      meta: JSON.stringify({ keyVersion: updated.keyVersion }),
    },
  });

  return NextResponse.json({
    organization: {
      id: updated.id,
      name: updated.name,
      publicKey: updated.publicKey,
      signingKeyConfirmedAt: updated.signingKeyConfirmedAt,
    },
  });
}
