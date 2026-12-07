"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { formReader, parsePropertyForm, type FieldErrors } from "@/lib/catalog-input";
import { AuthorizationError, requireRoleForAction } from "@/server/auth";
import { createProperty, updateProperty } from "@/server/catalog";

export type SaveState = { status: "idle" | "saved" | "invalid" | "error"; errors: FieldErrors; message: string | null };

/**
 * Create (propertyId = null) or update a property. The organization comes from the
 * signed-in admin; uploaded image URLs are re-validated against that organization.
 */
export async function saveProperty(propertyId: string | null, _prev: SaveState, formData: FormData): Promise<SaveState> {
  let actor;
  try {
    actor = await requireRoleForAction("admin");
  } catch (e) {
    if (e instanceof AuthorizationError) return { status: "error", errors: {}, message: "Your session expired. Sign in again." };
    throw e;
  }

  const parsed = parsePropertyForm(formReader(formData), {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
    organizationId: actor.organizationId,
  });
  if (!parsed.ok) return { status: "invalid", errors: parsed.errors, message: "Please fix the highlighted fields." };

  const db = getDb();
  if (propertyId === null) {
    const { id } = await createProperty(db, actor.organizationId, parsed.data);
    revalidatePath("/admin/properties");
    redirect(`/admin/properties/${id}?created=1`);
  }

  const ok = await updateProperty(db, actor.organizationId, propertyId, parsed.data);
  if (!ok) return { status: "error", errors: {}, message: "This property no longer exists." };
  revalidatePath("/admin/properties");
  revalidatePath(`/admin/properties/${propertyId}`);
  revalidatePath("/p", "layout"); // guest pages show the new content immediately
  return { status: "saved", errors: {}, message: "Saved." };
}
