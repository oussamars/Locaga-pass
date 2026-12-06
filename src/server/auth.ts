import "server-only";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb, type Database } from "@/db/client";
import { profiles } from "@/db/schema";
import { authorize, homeFor, type Actor, type Role } from "@/lib/authz";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Server-side identity & authorization — the real security boundary.
 *
 * Identity comes from Supabase Auth: getClaims() verifies the JWT signature, so a
 * forged cookie is rejected. Role, organization and partner come from OUR database
 * (profiles table), never from the request.
 */

export class AuthorizationError extends Error {
  constructor(public readonly decision: "unauthenticated" | "forbidden") {
    super(decision === "unauthenticated" ? "Not signed in" : "Not allowed");
    this.name = "AuthorizationError";
  }
}

/** Loads the app profile for a verified Supabase user id. */
export async function getActorByUserId(db: Database, userId: string): Promise<Actor | null> {
  const [row] = await db
    .select({
      userId: profiles.userId,
      organizationId: profiles.organizationId,
      role: profiles.role,
      partnerId: profiles.partnerId,
      displayName: profiles.displayName,
    })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);
  return row ?? null;
}

/** Current actor for this request (memoised per request with React cache). */
export const getCurrentActor = cache(async (): Promise<Actor | null> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) return null;
  return getActorByUserId(getDb(), userId);
});

/**
 * For pages and layouts: redirects instead of rendering when access is denied.
 * - not signed in → /login
 * - wrong role → that user's own home (a partner opening /admin lands on /partner)
 */
export async function requireRole(...allowed: Role[]): Promise<Actor> {
  const actor = await getCurrentActor();
  const decision = authorize(actor, allowed);
  if (decision === "unauthenticated" || !actor) redirect("/login");
  if (decision === "forbidden") redirect(actor.role === "partner" && !actor.partnerId ? "/login" : homeFor(actor.role));
  return actor;
}

/** For Server Actions / Route Handlers: throws instead of redirecting. */
export async function requireRoleForAction(...allowed: Role[]): Promise<Actor> {
  const actor = await getCurrentActor();
  const decision = authorize(actor, allowed);
  if (decision !== "ok" || !actor) throw new AuthorizationError(decision === "ok" ? "unauthenticated" : decision);
  return actor;
}
