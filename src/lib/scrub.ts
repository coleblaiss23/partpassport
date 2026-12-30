const SENSITIVE_KEY =
  /(^pass(word)?$|secret|token|authorization|cookie|api[_-]?key|private|signing|pem|cert(?:ificate)?|pdf|file|document|image|html|extracted|payload|session|content-?disposition|^body$|^content$)/i;

/** Deep-clone-ish scrub for error/analytics payloads. Counts/ids/hashes stay; content goes. */
export function scrubSensitive<T>(input: T, depth = 0): T {
  if (input == null || depth > 6) return input;
  if (typeof input === "string") {
    if (input.length > 500) return "[redacted:long]" as T;
    if (/BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY/.test(input)) return "[redacted:key]" as T;
    if (/^pp_live_[a-f0-9]{48}$/i.test(input)) return "[redacted:apikey]" as T;
    if (/^data:(application|image)\//i.test(input)) return "[redacted:binary]" as T;
    return input;
  }
  if (typeof input !== "object") return input;
  if (Array.isArray(input)) {
    return input.map((v) => scrubSensitive(v, depth + 1)) as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (SENSITIVE_KEY.test(k)) {
      out[k] = "[redacted]";
      continue;
    }
    out[k] = scrubSensitive(v, depth + 1);
  }
  return out as T;
}

/** Headers safe to attach to error events (never Authorization / Cookie / etc.). */
export function scrubHeaders(headers: Headers | Record<string, string> | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headers) return out;
  const entries =
    headers instanceof Headers
      ? [...headers.entries()]
      : Object.entries(headers);
  for (const [k, v] of entries) {
    if (SENSITIVE_KEY.test(k)) {
      out[k] = "[redacted]";
    } else {
      out[k] = String(v).slice(0, 200);
    }
  }
  return out;
}
