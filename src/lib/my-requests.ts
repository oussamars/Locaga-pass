import { normalizeCode } from "./codes";

/**
 * "My requests" for guests, without an account: the references of requests sent from
 * this browser are kept in a cookie scoped to the property's path (/p/<slug>).
 *
 * The cookie grants nothing by itself: the list is read through the same public query as
 * the status page (no name, phone or email; filtered by property), and a reference is
 * already the key to its status page. Editing the cookie is therefore no different from
 * typing a reference into the URL.
 */
export const MY_REQUESTS_COOKIE = "lp_req";
export const MY_REQUESTS_MAX = 20;
export const MY_REQUESTS_MAX_AGE = 60 * 60 * 24 * 90; // 90 days: longer than any stay

const REFERENCE = /^REQ-[2-9A-HJKMNP-Z]{6}$/;

export function isRequestReference(value: string): boolean {
  return REFERENCE.test(value);
}

/** Valid, unique references from the cookie value, newest first, at most MAX. */
export function parseMyRequests(value: string | undefined): string[] {
  if (!value) return [];
  const refs = value
    .split(".")
    .map((part) => normalizeCode(part))
    .filter(isRequestReference);
  return [...new Set(refs)].slice(0, MY_REQUESTS_MAX);
}

/** Cookie value with `reference` moved to the front (oldest dropped beyond MAX). */
export function addToMyRequests(value: string | undefined, reference: string): string {
  const ref = normalizeCode(reference);
  if (!isRequestReference(ref)) throw new Error("Invalid request reference");
  return [ref, ...parseMyRequests(value).filter((r) => r !== ref)].slice(0, MY_REQUESTS_MAX).join(".");
}

export function myRequestsCookiePath(publicSlug: string): string {
  return `/p/${publicSlug}`;
}
