"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { normalizeCode } from "@/lib/codes";
import { serverEnv } from "@/lib/env";
import { isRequestReference } from "@/lib/my-requests";
import { getPublishedPropertyBySlug } from "@/server/guest";
import { rememberMyRequest } from "@/server/my-requests";
import { clientIp, consumeRateLimit, hashClientKey } from "@/server/rate-limit";
import { getPublicRequest } from "@/server/requests";

export type FindRequestState = { status: "idle" | "invalid" | "not_found" | "rate_limited"; value: string };

// Generous for real guests (typos), but makes guessing references through this form slow.
const RATE_LIMIT = { limit: 20, windowSeconds: 600 };

/**
 * "Find a request" (public): a guest types a reference (e.g. from another phone or from
 * WhatsApp). If it exists FOR THIS PROPERTY, it is added to this browser's list and the
 * guest is sent to its status page. Same answer for "malformed elsewhere" and "unknown",
 * so the form reveals nothing about other properties.
 */
export async function findMyRequest(slug: string, _prev: FindRequestState, formData: FormData): Promise<FindRequestState> {
  const value = String(formData.get("reference") ?? "").slice(0, 40);
  const typed = normalizeCode(value);
  const reference = /^REQ-/.test(typed) ? typed : `REQ-${typed}`; // "7K2P9X" is accepted too
  if (!isRequestReference(reference)) return { status: "invalid", value };

  const db = getDb();
  const rate = await consumeRateLimit(db, {
    key: `lookup:${hashClientKey(clientIp(await headers()), serverEnv().RATE_LIMIT_SALT)}`,
    ...RATE_LIMIT,
  });
  if (!rate.allowed) return { status: "rate_limited", value };

  const property = await getPublishedPropertyBySlug(db, slug);
  const request = property ? await getPublicRequest(db, property.id, reference) : null;
  if (!property || !request) return { status: "not_found", value };

  await rememberMyRequest(property.publicSlug, request.reference);
  redirect(`/p/${property.publicSlug}/requests/${request.reference}`);
}
