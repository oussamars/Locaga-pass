"use client";

import { BellRing, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { detectArrivals } from "@/lib/live-arrivals";

const INTERVAL_MS = 30_000;
// Creation time of the newest request this browser tab has seen. Kept in sessionStorage,
// not component state: the component can be re-created on refresh/navigation.
const SEEN_KEY = "locaga:admin:lastArrivalAt";

/**
 * Keeps admin pages fresh without a manual reload:
 * - re-fetches server data every 30 s and when the tab regains focus, only while the tab
 *   is visible (no polling from background tabs);
 * - when requests were CREATED since the tab last looked, shows an announced banner (by
 *   creation time, not by count: an arrival while a colleague confirms another request
 *   leaves the count unchanged);
 * - puts the number of new requests in the browser tab title, e.g. "(2) Requests · LOCAGA Admin".
 */
export function LiveRefresh({ newCount, arrivals }: { newCount: number; arrivals: string[] }) {
  const router = useRouter();
  const [arrived, setArrived] = useState(0);

  useEffect(() => {
    // Timer and visibility changes only refresh a visible tab (no background polling).
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    // Focus means the person is looking at this tab right now: always refresh.
    const refreshNow = () => router.refresh();
    const timer = window.setInterval(refreshIfVisible, INTERVAL_MS);
    document.addEventListener("visibilitychange", refreshIfVisible);
    window.addEventListener("focus", refreshNow);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
      window.removeEventListener("focus", refreshNow);
    };
  }, [router]);

  const arrivalsKey = arrivals.join(","); // stable dependency (a new array on every render)
  useEffect(() => {
    const result = detectArrivals(window.sessionStorage.getItem(SEEN_KEY), arrivalsKey ? arrivalsKey.split(",") : []);
    // Deferred so React doesn't render twice synchronously from inside an effect.
    if (result.arrived > 0) queueMicrotask(() => setArrived((n) => n + result.arrived));
    window.sessionStorage.setItem(SEEN_KEY, result.lastSeen);
  }, [arrivalsKey]);

  // Tab title prefix "(n)". Next rewrites document.title from page metadata on navigation
  // and on router.refresh(), which re-renders this component; so re-apply after EVERY
  // render (no dependency list), not only when the count changes.
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\)\s*/, "");
    const wanted = newCount > 0 ? `(${newCount}) ${base}` : base;
    if (document.title !== wanted) document.title = wanted;
  });

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-50">
      {arrived > 0 && (
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-primary px-4 py-3 text-sm text-white shadow-[0_18px_40px_-12px_rgb(6_28_43/0.55)]" data-testid="new-request-banner">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gold-2 text-deep">
            <BellRing className="size-4" aria-hidden />
          </span>
          <span>
            {arrived === 1 ? "1 new request just arrived." : `${arrived} new requests just arrived.`}{" "}
            <Link href="/admin/requests?status=new" onClick={() => setArrived(0)} className="font-semibold text-white underline underline-offset-2">
              Open inbox
            </Link>
          </span>
          <button type="button" onClick={() => setArrived(0)} aria-label="Dismiss" className="rounded-md p-1 text-rail-ink hover:bg-white/10 hover:text-white">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
