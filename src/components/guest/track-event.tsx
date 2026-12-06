"use client";

import { useEffect } from "react";

type EventPayload = { type: "page_view"; slug: string } | { type: "service_view"; slug: string; serviceId: string };

/**
 * Fires one analytics beacon after the page is shown in a real browser (link
 * prefetches and bots that don't run JS aren't counted). Failures are ignored:
 * analytics must never break the guest experience.
 */
export function TrackEvent(props: EventPayload) {
  const body = JSON.stringify(props);
  useEffect(() => {
    fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  }, [body]);
  return null;
}
