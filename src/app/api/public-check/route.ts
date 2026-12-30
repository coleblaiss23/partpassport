import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";
import { AiNotConfigured, extractCert, localFlags } from "@/lib/extract";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { globalChecksToday } from "@/lib/usage";
import { verifyTurnstile } from "@/lib/turnstile";
import { DISCLAIMER_STANDARD } from "@/lib/disclaimer";
import { normPN, serialInRange } from "@/lib/normalize";
import { sendEmail } from "@/lib/email";
import {
  PUBLIC_CHECK_MAX_BYTES,
  parsePublicCheckEmail,
  publicCheckEnabled,
  publicCheckGlobalDailyLimit,
  publicCheckIpDailyLimit,
  publicCheckRateKeys,
  publicChecksToday,
} from "@/lib/publicCheck";

export const runtime = "nodejs";
export const maxDuration = 60;

const err = (status: number, error: string, extra: object = {}) =>
  NextResponse.json({ error, ...extra }, { status });

function reportEmailHtml(opts: {
  extracted: Record<string, unknown>;
  redFlags: string[];
  certificateHash: string;
  safetyCount: number;
}) {
  const rows = [
    ["Part number", opts.extracted.partNumber],
    ["Serial / batch", opts.extracted.serial],
    ["Organization", opts.extracted.organization],
    ["Tracking no.", opts.extracted.trackingNumber],
    ["Description", opts.extracted.description],
    ["Status / work", opts.extracted.status],
    ["Approval no.", opts.extracted.approvalNumber],
    ["Date", opts.extracted.date],
  ]
    .map(
      ([l, v]) =>
        `<tr><td style="padding:4px 8px;color:#666">${l}</td><td style="padding:4px 8px">${
          v == null || v === "" ? "not found" : String(v)
        }</td></tr>`
    )
    .join("");
  const flags =
    opts.redFlags.length === 0
      ? "<p>No issues detected in the document.</p>"
      : `<ul>${opts.redFlags.map((f) => `<li>${escapeHtml(f)}</li>`).join("")}</ul>`;
  return `
    <p>Your SerialAV public certificate check result:</p>
    ${flags}
    <table>${rows}</table>
    <p style="font-size:12px;color:#666">File SHA-256: ${escapeHtml(opts.certificateHash)}</p>
    <p style="font-size:12px;color:#666">Safety-data matches in imported sources: ${opts.safetyCount}</p>
    <p style="font-size:12px;color:#666">${escapeHtml(DISCLAIMER_STANDARD)}</p>
  `;
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function POST(request: Request) {
  if (!publicCheckEnabled()) {
    return err(503, "Public certificate check is temporarily unavailable.", {
      requestAccessUrl: "/request-access",
    });
  }

  const ip = clientIp(request);
  const keys = publicCheckRateKeys(ip);
  const ipMax = publicCheckIpDailyLimit();
  const globalMax = publicCheckGlobalDailyLimit();

  if (!(await rateLimit(keys.ip, ipMax, keys.windowMs))) {
    return err(
      429,
      "Daily check limit reached for this connection. Request access for higher volume.",
      { requestAccessUrl: "/request-access", limit: "ip" }
    );
  }
  if (!(await rateLimit(keys.global, globalMax, keys.windowMs))) {
    return err(
      429,
      "Today's free public checks are full. Request access and we'll set you up.",
      { requestAccessUrl: "/request-access", limit: "global" }
    );
  }

  // Soft mirror of rate limiter via DB count (shared across instances without Redis).
  if ((await publicChecksToday()) >= globalMax) {
    return err(
      429,
      "Today's free public checks are full. Request access and we'll set you up.",
      { requestAccessUrl: "/request-access", limit: "global" }
    );
  }

  const cap = Number(process.env.AI_DAILY_CAP) || 500;
  if ((await globalChecksToday()) >= cap) {
    return err(
      503,
      "Daily analysis capacity reached. Please try again tomorrow or request access.",
      { requestAccessUrl: "/request-access" }
    );
  }

  try {
    const form = await request.formData();
    const file = form.get("file");
    const turnstileToken =
      (typeof form.get("cf-turnstile-response") === "string"
        ? (form.get("cf-turnstile-response") as string)
        : null) ??
      (typeof form.get("turnstileToken") === "string" ? (form.get("turnstileToken") as string) : null);

    const bot = await verifyTurnstile(turnstileToken, ip);
    if (!bot.ok) return err(403, bot.error);

    const emailParsed = parsePublicCheckEmail({
      email: form.get("email"),
      emailConsent: form.get("emailConsent"),
    });
    if (!emailParsed.ok) return err(400, emailParsed.error);

    if (!(file instanceof File)) return err(400, "No file uploaded");
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return err(415, "PDF files only");
    }
    if (file.size > PUBLIC_CHECK_MAX_BYTES) return err(413, "File over 10 MB");

    const buffer = Buffer.from(await file.arrayBuffer());
    const sha256 = createHash("sha256").update(buffer).digest("hex");
    // PDF buffer is local only — never written to storage or CertificateCheck.
    const { data, mode } = await extractCert(buffer.toString("base64"));
    const redFlags = [...new Set([...localFlags(data), ...(data.redFlags ?? [])])];

    const pn = typeof data.partNumber === "string" ? data.partNumber : "";
    const serial = typeof data.serial === "string" ? data.serial : "";
    const safety = pn
      ? (
          await prisma.safetyFlag.findMany({
            where: { partNumberNorm: normPN(pn) },
            select: {
              source: true,
              referenceId: true,
              description: true,
              serialRangeStart: true,
              serialRangeEnd: true,
              url: true,
            },
          })
        ).filter((f) => serialInRange(serial, f.serialRangeStart, f.serialRangeEnd))
      : [];

    if (safety.length) {
      redFlags.push(
        `Safety data: ${safety.length} match(es) in imported FAA/other sources for this part number.`
      );
    }

    await prisma.publicCheckUsage.create({
      data: {
        email: emailParsed.email,
        emailConsentAt: emailParsed.email ? new Date() : null,
      },
    });

    if (emailParsed.email) {
      await sendEmail({
        to: emailParsed.email,
        subject: "Your SerialAV certificate check",
        html: reportEmailHtml({
          extracted: data as Record<string, unknown>,
          redFlags,
          certificateHash: sha256,
          safetyCount: safety.length,
        }),
        text: `${DISCLAIMER_STANDARD}\n\nFindings: ${redFlags.join("; ") || "none"}`,
      });
    }

    return NextResponse.json({
      mode,
      certificateHash: sha256,
      extracted: data,
      redFlags,
      safety: safety.map((s) => ({
        source: s.source,
        referenceId: s.referenceId,
        description: s.description,
        url: s.url,
      })),
      disclaimer: DISCLAIMER_STANDARD,
      // Explicit: nothing persisted beyond anonymous usage (+ optional email).
      retained: { pdf: false, extract: false, email: Boolean(emailParsed.email) },
    });
  } catch (e) {
    console.error("[public-check] failed:", e);
    if (e instanceof AiNotConfigured) return err(503, e.message);
    const status = (e as { status?: number }).status;
    if (status === 401)
      return err(502, "The document analysis provider rejected the API key.");
    if (status === 429)
      return err(429, "The document analysis provider is rate limiting. Try again shortly.");
    if (status === 400 || status === 402)
      return err(502, "The document analysis provider refused the request.");
    return err(500, "Analysis failed. Please try again.");
  }
}
