/**
 * Next.js instrumentation hook. Loads Sentry when SENTRY_DSN is set.
 * PII scrubbing: never send certificate contents or keys.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.SENTRY_DSN) {
    const Sentry = await import("@sentry/nextjs");
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      tracesSampleRate: 0.1,
      beforeSend(event) {
        if (event.request?.data && typeof event.request.data === "object") {
          const data = event.request.data as Record<string, unknown>;
          for (const k of Object.keys(data)) {
            const lower = k.toLowerCase();
            if (
              lower.includes("key") ||
              lower.includes("pass") ||
              lower.includes("cert") ||
              lower.includes("pdf") ||
              lower.includes("private")
            ) {
              data[k] = "[redacted]";
            }
          }
        }
        return event;
      },
    });
  }
}
