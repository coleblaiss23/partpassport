/**
 * Next.js instrumentation hook. Loads Sentry when SENTRY_DSN is set.
 * Scrubs request bodies/headers — never send certificate contents, keys, or tokens.
 */
import { scrubSensitive } from "@/lib/scrub";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.SENTRY_DSN) {
    const Sentry = await import("@sentry/nextjs");
    const release =
      process.env.SENTRY_RELEASE || process.env.VERCEL_GIT_COMMIT_SHA || undefined;
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      release,
      tracesSampleRate: 0.1,
      beforeSend(event) {
        if (event.request) {
          if (event.request.data && typeof event.request.data === "object") {
            event.request.data = scrubSensitive(event.request.data as Record<string, unknown>);
          } else if (typeof event.request.data === "string") {
            event.request.data = "[redacted:body]";
          }
          if (event.request.headers) {
            event.request.headers = scrubSensitive(event.request.headers) as Record<string, string>;
          }
          if (event.request.cookies) {
            event.request.cookies = {};
          }
        }
        if (event.extra) {
          event.extra = scrubSensitive(event.extra as Record<string, unknown>);
        }
        return event;
      },
    });
  }
}
