import { createHash, randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { readJson } from "@/lib/api";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { emailConfigured, magicLinkEmailHtml, sendEmail } from "@/lib/email";

const TTL_MS = 15 * 60_000;

function hashToken(raw: string) {
  return createHash("sha256").update(raw).digest("hex");
}

/** Request a magic-link login email. Always returns ok to avoid email enumeration. */
export async function POST(request: Request) {
  if (!(await rateLimit(`magic:${clientIp(request)}`, 5, 60_000))) {
    return NextResponse.json({ error: "Too many requests. Wait a minute." }, { status: 429 });
  }

  const body = await readJson(request);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || !email.includes("@") || email.length > 200) {
    return NextResponse.json({ error: "Valid work email required" }, { status: 400 });
  }

  const org = await prisma.organization.findFirst({
    where: { active: true, contactEmail: email },
    orderBy: { createdAt: "desc" },
  });

  // Uniform response whether or not the email matches an org.
  if (!org) {
    return NextResponse.json({
      ok: true,
      message: "If that email is on file, a sign-in link is on its way.",
    });
  }

  const raw = randomBytes(32).toString("base64url");
  await prisma.magicLinkToken.create({
    data: {
      organizationId: org.id,
      email,
      tokenHash: hashToken(raw),
      expiresAt: new Date(Date.now() + TTL_MS),
    },
  });

  const base = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
  const loginUrl = `${base}/api/auth/magic-link/verify?token=${encodeURIComponent(raw)}`;

  if (emailConfigured()) {
    await sendEmail({
      to: email,
      subject: "Sign in to PartPassport",
      html: magicLinkEmailHtml({ loginUrl, orgName: org.name }),
      text: `Sign in: ${loginUrl}\nExpires in 15 minutes. Restores session only — not your signing key.`,
    });
  } else if (process.env.NODE_ENV !== "production") {
    console.info("[magic-link] email not configured; link:", loginUrl);
  }

  return NextResponse.json({
    ok: true,
    message: "If that email is on file, a sign-in link is on its way.",
    ...(process.env.NODE_ENV !== "production" && !emailConfigured() ? { devLink: loginUrl } : {}),
  });
}
