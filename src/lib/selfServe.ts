/**
 * Pilot-first launch: self-serve signup/checkout for new orgs is off unless
 * NEXT_PUBLIC_SELF_SERVE=1. Logged-in orgs can still change plans via Billing.
 */
export function selfServeEnabled(): boolean {
  const v = (process.env.NEXT_PUBLIC_SELF_SERVE ?? "0").trim().toLowerCase();
  return v === "1" || v === "true" || v === "on" || v === "yes";
}

export function planCheckoutHref(plan: string): string {
  const p = plan.toLowerCase();
  if (selfServeEnabled()) return `/signup?plan=${p}`;
  return `/request-access?plan=${p}`;
}
