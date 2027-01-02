"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { formReader } from "@/lib/catalog-input";
import { parseLocalPlaceForm } from "@/lib/local-places";
import { AuthorizationError, requireRoleForAction } from "@/server/auth";
import { createLocalPlace, deleteLocalPlace, updateLocalPlace } from "@/server/local-places";
import type { SaveState } from "../properties/actions";

const SESSION_EXPIRED: SaveState = { status: "error", errors: {}, message: "Your session expired. Sign in again." };
const GONE: SaveState = { status: "error", errors: {}, message: "This place no longer exists." };

function revalidatePlaces() {
  revalidatePath("/admin/local-guide", "layout");
  revalidatePath("/p", "layout"); // guest pages show the change immediately
}

/** Create (placeId = null) or update a place for the admin's organization. */
export async function saveLocalPlace(placeId: string | null, _prev: SaveState, formData: FormData): Promise<SaveState> {
  let actor;
  try {
    actor = await requireRoleForAction("admin");
  } catch (e) {
    if (e instanceof AuthorizationError) return SESSION_EXPIRED;
    throw e;
  }

  const parsed = parseLocalPlaceForm(formReader(formData), {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
    organizationId: actor.organizationId,
  });
  if (!parsed.ok) return { status: "invalid", errors: parsed.errors, message: "Please fix the highlighted fields." };

  const db = getDb();
  if (placeId === null) {
    const { id } = await createLocalPlace(db, actor.organizationId, parsed.data);
    revalidatePlaces();
    redirect(`/admin/local-guide/${id}?created=1`);
  }

  if (!(await updateLocalPlace(db, actor.organizationId, placeId, parsed.data))) return GONE;
  revalidatePlaces();
  return { status: "saved", errors: {}, message: "Saved." };
}

export async function removeLocalPlace(placeId: string, prev: SaveState): Promise<SaveState> {
  void prev; // required by useActionState
  let actor;
  try {
    actor = await requireRoleForAction("admin");
  } catch (e) {
    if (e instanceof AuthorizationError) return SESSION_EXPIRED;
    throw e;
  }
  if (!(await deleteLocalPlace(getDb(), actor.organizationId, placeId))) return GONE;
  revalidatePlaces();
  redirect("/admin/local-guide?deleted=1");
}
