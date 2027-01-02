"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";
import { removeLocalPlace } from "@/app/admin/local-guide/actions";
import type { SaveState } from "@/app/admin/properties/actions";
import { Button } from "@/components/ui/button";

const initialState: SaveState = { status: "idle", errors: {}, message: null };

/** Two deliberate steps: "Delete place…" only reveals the confirmation. */
export function LocalPlaceDelete({ placeId, name }: { placeId: string; name: string }) {
  const [confirming, setConfirming] = useState(false);
  const [state, formAction, pending] = useActionState(removeLocalPlace.bind(null, placeId), initialState);

  return (
    <section aria-labelledby="delete-place" className="admin-card space-y-3 p-6">
      <h2 id="delete-place" className="font-display text-xl leading-tight">
        Delete this place
      </h2>
      {confirming ? (
        <form action={formAction} className="space-y-3">
          <p className="text-sm">
            Delete <strong>{name}</strong> for good? This can’t be undone.
          </p>
          <div className="flex flex-wrap gap-2">
            {/* Focus lands on the safe choice when the confirmation opens. */}
            <Button type="button" variant="outline" autoFocus disabled={pending} onClick={() => setConfirming(false)}>
              Keep it
            </Button>
            <Button type="submit" disabled={pending} className="bg-destructive text-white hover:bg-destructive/90">
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Trash2 aria-hidden />} Yes, delete
            </Button>
          </div>
        </form>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">To hide it from guests for a while, set its status to Draft instead.</p>
          <Button type="button" variant="outline" onClick={() => setConfirming(true)}>
            <Trash2 aria-hidden /> Delete place…
          </Button>
        </>
      )}
      {state.message && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {state.message}
        </p>
      )}
    </section>
  );
}
