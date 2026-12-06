/**
 * Pure authorization rules (no I/O) — unit-tested in tests/unit/authz.test.ts.
 * src/server/auth.ts resolves the Actor from the verified session and applies these.
 */
export type Role = "admin" | "partner";

export type Actor = {
  userId: string;
  organizationId: string;
  role: Role;
  /** Set only for partner merchants: the partner business they belong to. */
  partnerId: string | null;
  displayName: string;
};

export type AuthDecision = "ok" | "unauthenticated" | "forbidden";

export function authorize(actor: Actor | null, allowed: readonly Role[]): AuthDecision {
  if (!actor) return "unauthenticated";
  if (!allowed.includes(actor.role)) return "forbidden";
  // A partner account without a partner link is misconfigured: deny rather than guess.
  if (actor.role === "partner" && !actor.partnerId) return "forbidden";
  return "ok";
}

/** Landing page for each role after login. */
export function homeFor(role: Role): "/admin" | "/partner" {
  return role === "admin" ? "/admin" : "/partner";
}

/**
 * Validates the ?next= redirect target after login. Only same-site relative paths
 * inside the user's own area are allowed (prevents open redirects such as //evil.com).
 */
export function safeNextPath(next: string | null | undefined, role: Role): string {
  const home = homeFor(role);
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return home;
  return next === home || next.startsWith(`${home}/`) ? next : home;
}
