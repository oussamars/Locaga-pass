"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { formReader, parseServiceForm } from "@/lib/catalog-input";
import { AuthorizationError, requireRoleForAction } from "@/server/auth";
import { createService, updateService } from "@/server/catalog";
import type { SaveState } from "../properties/actions";

/** Create (serviceId = null) or update a catalogue service for the admin's organization. */
export async function saveService(serviceId: string | null, _prev: SaveState, formData: FormData): Promise<SaveState> {
  let actor;
  try {
    actor = await requireRoleForAction("admin");
  } catch (e) {
    if (e instanceof AuthorizationError) return { status: "error", errors: {}, message: "Your session expired. Sign in again." };
    throw e;
  }

  const parsed = parseServiceForm(formReader(formData), {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
    organizationId: actor.organizationId,
  });
  if (!parsed.ok) return { status: "invalid", errors: parsed.errors, message: "Please fix the highlighted fields." };

  const db = getDb();
  if (serviceId === null) {
    const { id } = await createService(db, actor.organizationId, parsed.data);
    revalidatePath("/admin/services");
    redirect(`/admin/services/${id}?created=1`);
  }

  const ok = await updateService(db, actor.organizationId, serviceId, parsed.data);
  if (!ok) return { status: "error", errors: {}, message: "This service no longer exists." };
  revalidatePath("/admin/services");
  revalidatePath(`/admin/services/${serviceId}`);
  revalidatePath("/p", "layout");
  return { status: "saved", errors: {}, message: "Saved." };
}
