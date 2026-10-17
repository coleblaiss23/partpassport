import { createPublicKey } from "crypto";

/** True if `pem` parses as an Ed25519 SPKI public key. */
export function isEd25519PublicKeyPem(pem: string): boolean {
  if (typeof pem !== "string" || !pem.includes("BEGIN PUBLIC KEY")) return false;
  try {
    const key = createPublicKey(pem);
    return key.asymmetricKeyType === "ed25519";
  } catch {
    return false;
  }
}
