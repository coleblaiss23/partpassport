/** Cloudflare Turnstile server verification. */

export async function verifyTurnstile(
  token: string | null | undefined,
  ip?: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) {
    // Dev / test without Turnstile configured — allow through.
    if (process.env.NODE_ENV === "production" && process.env.PUBLIC_CHECK_ENABLED === "1") {
      return { ok: false, error: "Bot check is not configured" };
    }
    return { ok: true };
  }
  if (!token || typeof token !== "string" || token.length > 2048) {
    return { ok: false, error: "Please complete the bot check" };
  }

  try {
    const body = new URLSearchParams();
    body.set("secret", secret);
    body.set("response", token);
    if (ip && ip !== "local") body.set("remoteip", ip);

    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(5000),
    });
    const j = (await r.json()) as { success?: boolean };
    if (!j.success) return { ok: false, error: "Bot check failed. Please try again." };
    return { ok: true };
  } catch {
    return { ok: false, error: "Bot check unavailable. Please try again." };
  }
}
