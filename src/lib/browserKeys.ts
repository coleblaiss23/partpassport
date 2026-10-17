/** Browser (WebCrypto) Ed25519 keypair helpers. Never send the private key to the server. */

const ED = { name: "Ed25519" } as unknown as AlgorithmIdentifier;

const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));

function derToPem(der: ArrayBuffer, label: "PUBLIC KEY" | "PRIVATE KEY"): string {
  const b64 = toB64(new Uint8Array(der));
  const lines = b64.match(/.{1,64}/g) ?? [b64];
  return `-----BEGIN ${label}-----\n${lines.join("\n")}\n-----END ${label}-----\n`;
}

export type BrowserKeyPair = { publicKey: string; privateKey: string };

/** Generate an Ed25519 keypair in SPKI / PKCS8 PEM (same format as server `generateKeypair`). */
export async function generateBrowserKeypair(): Promise<BrowserKeyPair> {
  const pair = (await crypto.subtle.generateKey(ED, true, ["sign", "verify"])) as CryptoKeyPair;
  const spki = await crypto.subtle.exportKey("spki", pair.publicKey);
  const pkcs8 = await crypto.subtle.exportKey("pkcs8", pair.privateKey);
  return {
    publicKey: derToPem(spki, "PUBLIC KEY"),
    privateKey: derToPem(pkcs8, "PRIVATE KEY"),
  };
}

export function passphraseStrengthHint(pass: string): { ok: boolean; hint: string } {
  if (pass.length < 8) return { ok: false, hint: "Use at least 8 characters." };
  if (pass.length < 12) return { ok: true, hint: "OK — longer is stronger." };
  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(pass)).length;
  if (classes >= 3) return { ok: true, hint: "Strong passphrase." };
  return { ok: true, hint: "Consider mixing letters, numbers, and symbols." };
}
