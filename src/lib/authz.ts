/**
 * Pure authorization rules (no I/O) — unit-tested in tests/unit/authz.test.ts.
 * src/server/auth.ts resolves the Actor from the verified session and applies these.
 *
 * MVP: a single "admin" role for LOCAGA staff. The Role union and `allowed` lists
 * keep the call sites ready for a future "staff" role without rewriting them.
 */
export type Role = "admin";

export type Actor = {
  userId: string;
  organizationId: string;
  role: Role;
  displayName: string;
};

export type AuthDecision = "ok" | "unauthenticated" | "forbidden";

export function authorize(actor: Actor | null, allowed: readonly Role[]): AuthDecision {
  if (!actor) return "unauthenticated";
  return allowed.includes(actor.role) ? "ok" : "forbidden";
}

/** Landing page after login. */
export const STAFF_HOME = "/admin";

/**
 * Validates the ?next= redirect target after login. Only same-site relative paths
 * inside the admin area are allowed (prevents open redirects such as //evil.com).
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return STAFF_HOME;
  return next === STAFF_HOME || next.startsWith(`${STAFF_HOME}/`) ? next : STAFF_HOME;
}
