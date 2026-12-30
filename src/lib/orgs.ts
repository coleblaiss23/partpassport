import type { Organization } from "@prisma/client";
import { prisma } from "./prisma";
import { generateKeypair } from "./signing";
import { hashKey, newApiKey } from "./auth";
import { normalizePlanId, type PlanId } from "./planLimits";

export type CreateOrgOptions = {
  faaCertNumber?: string | null;
  contactEmail?: string | null;
  /** When true (admin / CLI), API key + private key are returned once and signing is confirmed. */
  withSecrets?: boolean;
};

type OrgSecrets = { org: Organization; apiKey: string; privateKey: string };
type OrgPlaceholder = { org: Organization; apiKey: null; privateKey: null };

/**
 * Creates an organization.
 * - Admin/CLI (`withSecrets: true`, default): real keypair, default API key, signingKeyConfirmedAt set.
 * - Self-serve checkout (`withSecrets: false`): placeholder public key, no API key,
 *   signingKeyConfirmedAt null — customer finishes keys in the browser at /dashboard/setup.
 */
export async function createOrgWithKeys(
  name: string,
  plan?: PlanId,
  options?: Exclude<CreateOrgOptions, "withSecrets"> & { withSecrets?: true } | string | null
): Promise<OrgSecrets>;
export async function createOrgWithKeys(
  name: string,
  plan: PlanId,
  options: CreateOrgOptions & { withSecrets: false }
): Promise<OrgPlaceholder>;
export async function createOrgWithKeys(
  name: string,
  plan: PlanId = "STARTER",
  options: CreateOrgOptions | string | null = {}
): Promise<OrgSecrets | OrgPlaceholder> {
  // Back-compat: third arg used to be faaCertNumber string.
  const opts: CreateOrgOptions =
    typeof options === "string" || options === null
      ? { faaCertNumber: options, withSecrets: true }
      : { withSecrets: true, ...options };

  const withSecrets = opts.withSecrets !== false;
  const { publicKey, privateKey } = generateKeypair();
  const normalized = normalizePlanId(plan);

  const contactEmail = opts.contactEmail?.trim().toLowerCase() || null;

  if (withSecrets) {
    const apiKey = newApiKey();
    const org = await prisma.organization.create({
      data: {
        name,
        plan: normalized,
        publicKey,
        faaCertNumber: opts.faaCertNumber ?? null,
        contactEmail,
        trialEndsAt: null,
        signingKeyConfirmedAt: new Date(),
        apiKeys: {
          create: { name: "Default", prefix: apiKey.slice(0, 12), hash: hashKey(apiKey) },
        },
      },
    });
    return { org, apiKey, privateKey };
  }

  const org = await prisma.organization.create({
    data: {
      name,
      plan: normalized,
      publicKey, // placeholder until browser setup replaces it
      faaCertNumber: opts.faaCertNumber ?? null,
      contactEmail,
      trialEndsAt: null,
      signingKeyConfirmedAt: null,
    },
  });
  return { org, apiKey: null, privateKey: null };
}
