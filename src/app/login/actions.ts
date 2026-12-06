"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { safeNextPath } from "@/lib/authz";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getActorByUserId } from "@/server/auth";

export type LoginState = { error: string | null; email: string };

const loginSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(200),
  next: z.string().max(200).optional(),
});

// One generic message for every failure: don't reveal whether an email exists.
const GENERIC_ERROR = "Incorrect email or password.";

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    password: formData.get("password"),
    next: formData.get("next") || undefined,
  });
  const email = String(formData.get("email") ?? "");
  if (!parsed.success) return { error: GENERIC_ERROR, email };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error || !data.user) return { error: GENERIC_ERROR, email };

  // A valid Supabase account without an app profile has no access to anything.
  const actor = await getActorByUserId(getDb(), data.user.id);
  if (!actor) {
    await supabase.auth.signOut();
    return { error: "This account has no access to LOCAGA Pass.", email };
  }

  redirect(safeNextPath(parsed.data.next, actor.role));
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}
