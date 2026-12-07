"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { madToMinor } from "@/lib/money";
import { AuthorizationError, requireRoleForAction } from "@/server/auth";
import { addRequestNote, transitionRequest, type TransitionFailure } from "@/server/requests";

export type TransitionState = { ok: boolean | null; message: string | null };

const schema = z.object({
  requestId: z.uuid(),
  to: z.enum(["confirmed", "rejected", "cancelled", "completed"]),
  finalAmount: z.string().max(20).optional(),
  note: z.string().max(500).optional(),
});

const FAILURE_MESSAGE: Record<TransitionFailure | "unauthorized" | "bad_input", string> = {
  not_found: "This request no longer exists.",
  invalid_transition: "This action isn't allowed for the request's current status.",
  conflict: "Someone else just updated this request. The page has been refreshed.",
  amount_required: "Enter the final sale amount to complete the request.",
  invalid_amount: "Enter a valid amount in MAD, e.g. 1200 or 1 250,50.",
  unauthorized: "Your session has expired. Please sign in again.",
  bad_input: "Invalid request.",
};

/** Staff action: change a request's status. Authorization and org scope are enforced here. */
export async function changeRequestStatus(_prev: TransitionState, formData: FormData): Promise<TransitionState> {
  let actor;
  try {
    actor = await requireRoleForAction("admin");
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, message: FAILURE_MESSAGE.unauthorized };
    throw error;
  }

  const parsed = schema.safeParse({
    requestId: formData.get("requestId"),
    to: formData.get("to"),
    finalAmount: formData.get("finalAmount") ?? undefined,
    note: formData.get("note") ?? undefined,
  });
  if (!parsed.success) return { ok: false, message: FAILURE_MESSAGE.bad_input };
  const { requestId, to, finalAmount, note } = parsed.data;

  let finalAmountMinor: number | undefined;
  if (to === "completed") {
    if (!finalAmount?.trim()) return { ok: false, message: FAILURE_MESSAGE.amount_required };
    try {
      finalAmountMinor = madToMinor(finalAmount);
    } catch {
      return { ok: false, message: FAILURE_MESSAGE.invalid_amount };
    }
  }

  const result = await transitionRequest(getDb(), { organizationId: actor.organizationId, actorUserId: actor.userId }, requestId, to, { finalAmountMinor, note });

  revalidatePath("/admin", "layout"); // refresh counts, inbox and this page
  return result.ok ? { ok: true, message: null } : { ok: false, message: FAILURE_MESSAGE[result.reason] };
}

const noteSchema = z.object({ requestId: z.uuid(), note: z.string().max(500) });

/** Staff action: add an internal note (no status change). */
export async function addNote(_prev: TransitionState, formData: FormData): Promise<TransitionState> {
  let actor;
  try {
    actor = await requireRoleForAction("admin");
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, message: FAILURE_MESSAGE.unauthorized };
    throw error;
  }
  const parsed = noteSchema.safeParse({ requestId: formData.get("requestId"), note: formData.get("note") });
  if (!parsed.success) return { ok: false, message: "Notes are limited to 500 characters." };
  const result = await addRequestNote(getDb(), { organizationId: actor.organizationId, actorUserId: actor.userId }, parsed.data.requestId, parsed.data.note);
  if (!result.ok) return { ok: false, message: result.reason === "empty" ? "Write a note first." : FAILURE_MESSAGE.not_found };
  revalidatePath(`/admin/requests/${parsed.data.requestId}`);
  return { ok: true, message: "Note added." };
}
