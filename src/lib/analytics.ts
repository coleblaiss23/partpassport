/** Lightweight funnel analytics (Plausible custom events when configured). */

export type FunnelEvent =
  | "request_access_submitted"
  | "signup_started"
  | "checkout_started"
  | "first_cert_check"
  | "first_part_registered"
  | "public_check_completed"
  | "profile_published"
  | "badge_viewed"
  | "share_link_opened"
  | "invite_sent"
  | "invite_claimed";

declare global {
  interface Window {
    plausible?: (event: string, opts?: { props?: Record<string, string> }) => void;
  }
}

export function trackFunnel(event: FunnelEvent, props?: Record<string, string>) {
  if (typeof window === "undefined") return;
  try {
    window.plausible?.(event, props ? { props } : undefined);
  } catch {
    /* ignore */
  }
}
