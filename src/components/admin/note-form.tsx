"use client";

import { Loader2, MessageSquarePlus } from "lucide-react";
import { startTransition, useActionState, useRef } from "react";
import { addNote, type TransitionState } from "@/app/admin/requests/[id]/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const initial: TransitionState = { ok: null, message: null };

/** Internal staff note on a request (doesn't change its status). */
export function NoteForm({ requestId }: { requestId: string }) {
  const [state, formAction, pending] = useActionState(addNote, initial);
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={formRef}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => {
          formAction(data);
          formRef.current?.reset(); // clear the textarea only after submitting
        });
      }}
      className="mt-4 space-y-2 border-t pt-4"
    >
      <input type="hidden" name="requestId" value={requestId} />
      <label htmlFor="internal-note" className="text-sm font-medium">
        Add an internal note
      </label>
      <Textarea id="internal-note" name="note" rows={2} maxLength={500} placeholder="e.g. Guest asked for delivery at 10 am — car ready" required />
      <div className="flex items-center gap-3">
        <Button type="submit" variant="outline" size="sm" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <MessageSquarePlus aria-hidden />} Add note
        </Button>
        {state.message && (
          <p role="status" className={`text-sm ${state.ok ? "text-emerald-700" : "text-destructive"}`}>
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}
