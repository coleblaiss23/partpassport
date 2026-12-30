/** Thin Resend wrapper. No-ops (with warn) when RESEND_API_KEY is unset. */

export type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  text?: string;
};

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim());
}

export async function sendEmail(input: SendEmailInput): Promise<{ ok: boolean; skipped?: boolean }> {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!key || !from) {
    console.warn("[email] RESEND_API_KEY / EMAIL_FROM unset; skip send:", input.subject);
    return { ok: true, skipped: true };
  }

  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [input.to],
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
  });

  if (!r.ok) {
    const body = await r.text().catch(() => "");
    console.error("[email] Resend failed", r.status, body.slice(0, 200));
    const { serverLog } = await import("@/lib/serverLog");
    const { captureServerError } = await import("@/lib/sentryReport");
    serverLog("email_failure", { status: r.status });
    void captureServerError(new Error(`Resend failed: ${r.status}`), {
      tags: { area: "email" },
      extra: { status: r.status },
    });
    return { ok: false };
  }
  return { ok: true };
}

export function welcomeEmailHtml(opts: { orgName: string; setupUrl: string }) {
  return `
    <p>Welcome to SerialAV — <strong>${escapeHtml(opts.orgName)}</strong>.</p>
    <p>Next step: set up your browser signing key (the private key never leaves your device).</p>
    <p><a href="${escapeHtml(opts.setupUrl)}">Open signing setup</a></p>
    <p>Magic-link login restores your session only. Your passphrase and encrypted vault backup are still required to sign custody events.</p>
  `;
}

export function magicLinkEmailHtml(opts: { loginUrl: string; orgName: string }) {
  return `
    <p>Sign in to SerialAV for <strong>${escapeHtml(opts.orgName)}</strong>.</p>
    <p><a href="${escapeHtml(opts.loginUrl)}">Open magic link</a> (expires in 15 minutes, single use).</p>
    <p>This restores your browser session only. It cannot restore your signing key — keep your passphrase and vault backup.</p>
  `;
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
