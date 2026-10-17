import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { makeSession, SESSION_COOKIE, SESSION_MAX_AGE } from "@/lib/session";

function hashToken(raw: string) {
  return createHash("sha256").update(raw).digest("hex");
}

const cookieBase = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: process.env.NODE_ENV === "production",
};

/** Consume a one-time magic link and set the org session cookie. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const raw = url.searchParams.get("token")?.trim() ?? "";
  const base = process.env.NEXT_PUBLIC_APP_URL || url.origin;

  if (!raw) {
    return NextResponse.redirect(`${base}/login?error=missing`);
  }

  const row = await prisma.magicLinkToken.findUnique({
    where: { tokenHash: hashToken(raw) },
    include: { organization: true },
  });

  if (!row || row.usedAt || row.expiresAt.getTime() < Date.now() || !row.organization.active) {
    return NextResponse.redirect(`${base}/login?error=expired`);
  }

  await prisma.magicLinkToken.update({
    where: { id: row.id },
    data: { usedAt: new Date() },
  });

  let token: string;
  try {
    token = makeSession(row.organizationId);
  } catch {
    return NextResponse.redirect(`${base}/login?error=config`);
  }

  const dest = row.organization.signingKeyConfirmedAt
    ? `${base}/dashboard`
    : `${base}/dashboard/setup`;

  const res = NextResponse.redirect(dest);
  res.cookies.set(SESSION_COOKIE, token, { ...cookieBase, maxAge: SESSION_MAX_AGE });
  return res;
}
