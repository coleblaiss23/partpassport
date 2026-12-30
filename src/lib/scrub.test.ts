import { describe, it, expect } from "vitest";
import { scrubHeaders, scrubSensitive } from "./scrub";

describe("scrubSensitive", () => {
  it("redacts sensitive field names and keeps safe counts/ids", () => {
    const out = scrubSensitive({
      organizationId: "org-a",
      checks: 3,
      pdf: "JVBERi0x...",
      extracted: { partNumber: "secret-pn" },
      apiKey: "pp_live_" + "a".repeat(48),
      nested: { authorization: "Bearer x", count: 1 },
    });
    expect(out.organizationId).toBe("org-a");
    expect(out.checks).toBe(3);
    expect(out.pdf).toBe("[redacted]");
    expect(out.extracted).toBe("[redacted]");
    expect(out.apiKey).toBe("[redacted]");
    expect((out.nested as { authorization: string; count: number }).authorization).toBe("[redacted]");
    expect((out.nested as { count: number }).count).toBe(1);
  });

  it("redacts PEM private keys in string values", () => {
    expect(scrubSensitive("-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----")).toBe(
      "[redacted:key]"
    );
  });
});

describe("scrubHeaders", () => {
  it("redacts Authorization and Cookie", () => {
    const h = scrubHeaders(
      new Headers({
        authorization: "Bearer pp_live_abc",
        cookie: "pp_session=xyz",
        "content-type": "application/json",
      })
    );
    expect(h.authorization).toBe("[redacted]");
    expect(h.cookie).toBe("[redacted]");
    expect(h["content-type"]).toBe("application/json");
  });
});
