import { describe, it, expect, afterEach } from "vitest";
import {
  parsePublicCheckEmail,
  publicCheckEnabled,
  publicCheckGlobalDailyLimit,
  publicCheckIpDailyLimit,
} from "./publicCheck";
import { CTA_TRACK_HISTORY, DISCLAIMER_SHORT, DISCLAIMER_STANDARD } from "./disclaimer";

describe("publicCheckEnabled kill switch", () => {
  const prev = process.env.PUBLIC_CHECK_ENABLED;
  afterEach(() => {
    if (prev === undefined) delete process.env.PUBLIC_CHECK_ENABLED;
    else process.env.PUBLIC_CHECK_ENABLED = prev;
  });

  it("is off unless PUBLIC_CHECK_ENABLED=1", () => {
    delete process.env.PUBLIC_CHECK_ENABLED;
    expect(publicCheckEnabled()).toBe(false);
    process.env.PUBLIC_CHECK_ENABLED = "0";
    expect(publicCheckEnabled()).toBe(false);
    process.env.PUBLIC_CHECK_ENABLED = "1";
    expect(publicCheckEnabled()).toBe(true);
  });
});

describe("public check limits", () => {
  it("defaults ip and global daily caps", () => {
    const ip = process.env.PUBLIC_CHECK_IP_DAILY;
    const g = process.env.PUBLIC_CHECK_GLOBAL_DAILY;
    delete process.env.PUBLIC_CHECK_IP_DAILY;
    delete process.env.PUBLIC_CHECK_GLOBAL_DAILY;
    expect(publicCheckIpDailyLimit()).toBe(5);
    expect(publicCheckGlobalDailyLimit()).toBe(100);
    if (ip !== undefined) process.env.PUBLIC_CHECK_IP_DAILY = ip;
    if (g !== undefined) process.env.PUBLIC_CHECK_GLOBAL_DAILY = g;
  });
});

describe("parsePublicCheckEmail consent", () => {
  it("allows empty email without consent", () => {
    expect(parsePublicCheckEmail({})).toEqual({ ok: true, email: null });
  });

  it("requires explicit consent when email is given", () => {
    const r = parsePublicCheckEmail({ email: "a@b.co" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/consent/i);
  });

  it("stores email only with consent", () => {
    expect(parsePublicCheckEmail({ email: "A@B.CO", emailConsent: true })).toEqual({
      ok: true,
      email: "a@b.co",
    });
  });
});

describe("disclaimer (rule 6)", () => {
  it("states automated review and not airworthiness", () => {
    for (const s of [DISCLAIMER_SHORT, DISCLAIMER_STANDARD, CTA_TRACK_HISTORY]) {
      expect(s.toLowerCase()).not.toMatch(/\bairworthy\b/);
      expect(s.toLowerCase()).not.toMatch(/\bcertified\b/);
    }
    expect(DISCLAIMER_STANDARD.toLowerCase()).toContain("not an airworthiness determination");
    expect(CTA_TRACK_HISTORY.toLowerCase()).toContain("request access");
  });
});
