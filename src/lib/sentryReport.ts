import { scrubHeaders, scrubSensitive } from "@/lib/scrub";

export type CaptureContext = {
  organizationId?: string | null;
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
  request?: Request | null;
};

/** Capture a server error to Sentry when configured. Never sends document bodies or secrets. */
export async function captureServerError(err: unknown, ctx: CaptureContext = {}): Promise<void> {
  if (!process.env.SENTRY_DSN?.trim()) return;
  try {
    const Sentry = await import("@sentry/nextjs");
    const release = process.env.SENTRY_RELEASE || process.env.VERCEL_GIT_COMMIT_SHA || undefined;
    Sentry.withScope((scope) => {
      if (release) scope.setTag("release", release);
      if (ctx.organizationId) scope.setTag("organizationId", ctx.organizationId);
      if (ctx.tags) {
        for (const [k, v] of Object.entries(ctx.tags)) scope.setTag(k, v);
      }
      if (ctx.extra) scope.setExtras(scrubSensitive(ctx.extra));
      if (ctx.request) {
        scope.setContext("request", {
          method: ctx.request.method,
          url: safeUrl(ctx.request.url),
          headers: scrubHeaders(ctx.request.headers),
        });
      }
      Sentry.captureException(err instanceof Error ? err : new Error(String(err)));
    });
  } catch {
    /* never let reporting break the request */
  }
}

function safeUrl(raw: string): string {
  try {
    const u = new URL(raw);
    return `${u.origin}${u.pathname}`;
  } catch {
    return "[invalid-url]";
  }
}
