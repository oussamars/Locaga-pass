"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { formReader, parseServiceForm } from "@/lib/catalog-input";
import { AuthorizationError, requireRoleForAction } from "@/server/auth";
import { createService, setServiceStatus, updateService } from "@/server/catalog";
import type { SaveState } from "../properties/actions";

/** Pages that show an existing service: the admin list, its edit page and the guest pages. */
function revalidateService(serviceId: string) {
  revalidatePath("/admin/services");
  revalidatePath(`/admin/services/${serviceId}`);
  revalidatePath("/p", "layout");
}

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
  revalidateService(serviceId);
  return { status: "saved", errors: {}, message: "Saved." };
}

const publishInput = z.object({ serviceId: z.guid(), published: z.boolean() });

/** Publish / hide switch of the service list. The input is typed `unknown`: it comes from the browser. */
export async function setServicePublished(input: unknown): Promise<{ error: string | null }> {
  let actor;
  try {
    actor = await requireRoleForAction("admin");
  } catch (e) {
    if (e instanceof AuthorizationError) return { error: "Your session expired. Sign in again." };
    throw e;
  }

  const parsed = publishInput.safeParse(input);
  if (!parsed.success) return { error: "Not saved. Reload the page and try again." };

  const { serviceId, published } = parsed.data;
  const ok = await setServiceStatus(getDb(), actor.organizationId, serviceId, published ? "published" : "draft");
  if (!ok) return { error: "This service no longer exists." };
  revalidateService(serviceId);
  return { error: null };
}
