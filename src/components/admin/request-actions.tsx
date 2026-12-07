"use client";

import { Ban, Check, CircleCheckBig, Loader2, X } from "lucide-react";
import { useActionState, useState } from "react";
import { changeRequestStatus, type TransitionState } from "@/app/admin/requests/[id]/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { RequestStatus } from "@/lib/request-status";

const initial: TransitionState = { ok: null, message: null };

/**
 * Status actions for one request. Only the transitions allowed from the current status
 * are shown; the server enforces the same rules regardless of what the UI sends.
 */
export function RequestActions({ requestId, allowed, suggestedAmount }: { requestId: string; allowed: readonly RequestStatus[]; suggestedAmount: string }) {
  const [state, formAction, pending] = useActionState(changeRequestStatus, initial);
  const [mode, setMode] = useState<"idle" | "complete">("idle");

  if (allowed.length === 0) {
    return <p className="text-sm text-muted-foreground">This request is closed. No further actions.</p>;
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="requestId" value={requestId} />
      {state.message && (
        <p role="alert" className={`rounded-lg px-3 py-2 text-sm ${state.ok ? "bg-emerald-50 text-emerald-900" : "bg-destructive/10 text-destructive"}`}>
          {state.message}
        </p>
      )}

      {mode === "complete" ? (
        <div className="space-y-3 rounded-lg border bg-secondary/40 p-4">
          <div className="space-y-1.5">
            <Label htmlFor="finalAmount">Final sale amount (MAD)</Label>
            <Input id="finalAmount" name="finalAmount" inputMode="decimal" defaultValue={suggestedAmount} required autoFocus className="max-w-48 tabular-nums" />
            <p className="text-xs text-muted-foreground">The amount actually charged to the guest. Pre-filled with the estimate.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="note-complete">Internal note (optional)</Label>
            <Textarea id="note-complete" name="note" rows={2} maxLength={500} placeholder="e.g. paid in cash on delivery" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" name="to" value="completed" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : <CircleCheckBig aria-hidden />} Mark as completed
            </Button>
            <Button type="button" variant="ghost" onClick={() => setMode("idle")}>
              Back
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="note">Internal note (optional)</Label>
            <Textarea id="note" name="note" rows={2} maxLength={500} placeholder="Visible to LOCAGA staff only" />
          </div>
          <div className="flex flex-wrap gap-2">
            {allowed.includes("confirmed") && (
              <Button type="submit" name="to" value="confirmed" disabled={pending}>
                {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Check aria-hidden />} Confirm
              </Button>
            )}
            {allowed.includes("completed") && (
              <Button type="button" onClick={() => setMode("complete")} disabled={pending}>
                <CircleCheckBig aria-hidden /> Complete…
              </Button>
            )}
            {allowed.includes("rejected") && (
              <Button type="submit" name="to" value="rejected" variant="outline" disabled={pending}>
                <X aria-hidden /> Reject (unavailable)
              </Button>
            )}
            {allowed.includes("cancelled") && (
              <Button type="submit" name="to" value="cancelled" variant="ghost" disabled={pending}>
                <Ban aria-hidden /> Cancel
              </Button>
            )}
          </div>
        </>
      )}
    </form>
  );
}
