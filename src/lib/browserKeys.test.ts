import { describe, it, expect } from "vitest";
import { generateBrowserKeypair, passphraseStrengthHint } from "./browserKeys";
import { privateKeyMatches } from "./keyVault";
import { signPayload, verifySignature } from "./signing";
import { isEd25519PublicKeyPem } from "./ed25519Pem";

describe("browserKeys", () => {
  it("passphraseStrengthHint enforces 8+ chars", () => {
    expect(passphraseStrengthHint("short").ok).toBe(false);
    expect(passphraseStrengthHint("longenough").ok).toBe(true);
  });

  it("generates Ed25519 PEM that round-trips privateKeyMatches and signs events", async () => {
    const pair = await generateBrowserKeypair();
    expect(isEd25519PublicKeyPem(pair.publicKey)).toBe(true);
    expect(await privateKeyMatches(pair.privateKey, pair.publicKey)).toBe(true);

    const payload = {
      partId: "part1",
      eventHash: "abc",
      timestamp: "2026-01-01T00:00:00.000Z",
    };
    const sig = signPayload(payload, pair.privateKey);
    expect(verifySignature(payload, sig, pair.publicKey)).toBe(true);
  });
});
