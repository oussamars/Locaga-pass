"use client";

import { useOptimistic, useState, useTransition } from "react";
import { setServicePublished } from "@/app/admin/services/actions";

/**
 * Publish / hide switch of one service. It sends the state it wants, not "toggle", so a
 * double click or an outdated tab can't flip the service the wrong way.
 */
export function PublishSwitch({ serviceId, title, published }: { serviceId: string; title: string; published: boolean }) {
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(published);
  const [error, setError] = useState<string | null>(null);

  function change() {
    if (pending) return;
    const next = !published;
    setError(null);
    startTransition(async () => {
      setShown(next);
      let message: string | null;
      try {
        message = (await setServicePublished({ serviceId, published: next })).error;
      } catch {
        message = "Not saved. Check your connection and try again.";
      }
      // State set after an await needs its own transition to land with the new server data.
      startTransition(() => setError(message));
    });
  }

  return (
    // z-10: above the row's stretched link, so this area never opens the edit page.
    <div className="relative z-10 w-fit">
      {/* aria-disabled, not disabled: a disabled button would lose the keyboard focus. */}
      <button
        type="button"
        role="switch"
        aria-checked={shown}
        aria-label={`Published: ${title}`}
        aria-busy={pending}
        aria-disabled={pending}
        onClick={change}
        className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg pr-1 text-xs font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring aria-busy:cursor-progress aria-busy:opacity-70"
      >
        <span aria-hidden className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${shown ? "bg-success" : "bg-neutral"}`}>
          <span className={`size-4 rounded-full bg-card transition-transform motion-reduce:transition-none ${shown ? "translate-x-4" : ""}`} />
        </span>
        <span className={`w-16 text-left ${shown ? "text-success" : "text-neutral"}`}>{shown ? "Published" : "Hidden"}</span>
      </button>
      {error && (
        <p role="alert" className="max-w-40 pb-1 text-xs font-medium whitespace-normal text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
