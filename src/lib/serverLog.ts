import { scrubSensitive } from "@/lib/scrub";

export type ServerLogEvent =
  | "analysis_failure"
  | "webhook_failure"
  | "ai_cap_hit"
  | "storage_error"
  | "email_failure";

/**
 * Structured JSON log line for ops. Never include document content, PDFs, keys, or tokens.
 */
export function serverLog(
  event: ServerLogEvent,
  fields: Record<string, unknown> = {}
): void {
  const line = {
    ts: new Date().toISOString(),
    level: event.endsWith("failure") || event.endsWith("error") || event === "ai_cap_hit" ? "error" : "info",
    event,
    ...scrubSensitive(fields),
  };
  console.error(JSON.stringify(line));
}
