"use client";

import { useEffect, useRef } from "react";

const SESSION_KEY = "pp_funnel_sk";

function sessionKey(): string {
  try {
    let k = sessionStorage.getItem(SESSION_KEY);
    if (!k) {
      k = crypto.randomUUID();
      sessionStorage.setItem(SESSION_KEY, k);
    }
    return k;
  } catch {
    return "anon";
  }
}

function post(event: string, props?: Record<string, string>) {
  const body = JSON.stringify({
    event,
    path: "/pricing",
    sessionKey: sessionKey(),
    props,
  });
  try {
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" });
      navigator.sendBeacon("/api/funnel", blob);
      return;
    }
  } catch {
    /* fall through */
  }
  void fetch("/api/funnel", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {});
}

/** Records pricing_viewed / pricing_left / checkout_canceled for the owner CRM. */
export function PricingFunnelBeacon() {
  const leftSent = useRef(false);

  useEffect(() => {
    post("pricing_viewed");

    const params = new URLSearchParams(window.location.search);
    if (params.get("checkout") === "cancel") {
      post("checkout_canceled");
    }

    const onLeave = () => {
      if (leftSent.current) return;
      // Skip "left" if they started checkout this session.
      try {
        if (sessionStorage.getItem("pp_checkout_started") === "1") return;
      } catch {
        /* ignore */
      }
      leftSent.current = true;
      post("pricing_left");
    };

    window.addEventListener("pagehide", onLeave);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") onLeave();
    });
    return () => {
      window.removeEventListener("pagehide", onLeave);
    };
  }, []);

  return null;
}

export function markCheckoutStartedClient() {
  try {
    sessionStorage.setItem("pp_checkout_started", "1");
  } catch {
    /* ignore */
  }
}

export function funnelSessionKeyClient(): string {
  return sessionKey();
}
