"use client";

import { BellRing, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const INTERVAL_MS = 30_000;
// Last "new" count this browser tab has seen. Kept in sessionStorage, not component state:
// the component can be re-created on refresh/navigation, which would forget the old value.
const SEEN_KEY = "locaga:admin:lastNewCount";

/**
 * Keeps admin pages fresh without a manual reload:
 * - re-fetches server data every 30 s and when the tab regains focus, only while the tab
 *   is visible (no polling from background tabs);
 * - when the number of new requests goes up, shows an announced banner and puts the
 *   count in the browser tab title, e.g. "(2) Requests · LOCAGA Admin".
 */
export function LiveRefresh({ newCount }: { newCount: number }) {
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

  useEffect(() => {
    const stored = window.sessionStorage.getItem(SEEN_KEY);
    const lastSeen = stored === null ? newCount : Number(stored);
    // Deferred so React doesn't render twice synchronously from inside an effect.
    if (newCount > lastSeen) queueMicrotask(() => setArrived((n) => n + (newCount - lastSeen)));
    window.sessionStorage.setItem(SEEN_KEY, String(newCount));
    const base = document.title.replace(/^\(\d+\)\s*/, "");
    document.title = newCount > 0 ? `(${newCount}) ${base}` : base;
  }, [newCount]);

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-50">
      {arrived > 0 && (
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950 shadow-lg" data-testid="new-request-banner">
          <BellRing className="size-4 shrink-0" aria-hidden />
          <span>
            {arrived === 1 ? "1 new request just arrived." : `${arrived} new requests just arrived.`}{" "}
            <Link href="/admin/requests?status=new" onClick={() => setArrived(0)} className="font-semibold underline">
              Open inbox
            </Link>
          </span>
          <button type="button" onClick={() => setArrived(0)} aria-label="Dismiss" className="rounded p-1 hover:bg-sky-100">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
