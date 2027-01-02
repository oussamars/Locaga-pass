"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { getDb } from "@/db/client";
import { analyticsEvents } from "@/db/schema";
import { isLocale } from "@/i18n/locale";
import { isConsultation } from "@/lib/categories";
import { serverEnv } from "@/lib/env";
import { todayIn, validateRequestInput, type RequestErrors } from "@/lib/request-input";
import { getPublishedPropertyBySlug, getPublishedService } from "@/server/guest";
import { clientIp, consumeRateLimit, hashClientKey } from "@/server/rate-limit";
import { rememberMyRequest } from "@/server/my-requests";
import { createServiceRequest } from "@/server/requests";

export type RequestFormState = {
  status: "idle" | "invalid" | "rate_limited" | "unavailable" | "error";
  errors: RequestErrors;
  values: Record<string, string>;
};

const FIELDS = [
  "guestName",
  "guestPhone",
  "guestEmail",
  "startDate",
  "endDate",
  "participants",
  "notes",
  "appointmentType",
  "preferredTime",
  "language",
  "transferDirection",
  "flightNumber",
  "flightTime",
] as const;
// 10 requests / 10 min / IP. Not lower: phones on one Wi-Fi (an apartment, an office,
// the demo room) share a single public IP.
const RATE_LIMIT = { limit: 10, windowSeconds: 600 };

/**
 * Guest request submission (public, unauthenticated).
 * `slug` and `serviceId` are only identifiers: the property and service are reloaded
 * from the database and must be published and belong to the same organization.
 * The estimate is computed on the server from the catalogue price.
 */
export async function submitServiceRequest(slug: string, serviceId: string, _prev: RequestFormState, formData: FormData): Promise<RequestFormState> {
  const values = Object.fromEntries(FIELDS.map((f) => [f, String(formData.get(f) ?? "").slice(0, 600)]));

  // Honeypot: real guests never see or fill the "website" field; bots often do.
  // Pretend success-less silence: show a generic error without revealing the trap.
  if (String(formData.get("website") ?? "") !== "") return { status: "error", errors: {}, values };

  const db = getDb();
  const property = await getPublishedPropertyBySlug(db, slug);
  const service = property ? await getPublishedService(db, property.organizationId, serviceId) : null;
  if (!property || !service) return { status: "unavailable", errors: {}, values };

  const validation = validateRequestInput(values, service.category, todayIn(), isConsultation(service.attributes));
  if (!validation.ok) return { status: "invalid", errors: validation.errors, values };

  const rate = await consumeRateLimit(db, {
    key: `request:${hashClientKey(clientIp(await headers()), serverEnv().RATE_LIMIT_SALT)}`,
    ...RATE_LIMIT,
  });
  if (!rate.allowed) return { status: "rate_limited", errors: {}, values };

  const locale = await getLocale();
  let reference: string;
  try {
    const created = await createServiceRequest(db, {
      organizationId: property.organizationId,
      propertyId: property.id,
      service,
      input: validation.data,
      locale: isLocale(locale) ? locale : "fr",
    });
    reference = created.reference;
    await db.insert(analyticsEvents).values({
      organizationId: property.organizationId,
      propertyId: property.id,
      type: "request_submitted",
      serviceId: service.id,
    });
  } catch (error) {
    console.error("[request] submission failed", error);
    return { status: "error", errors: {}, values };
  }

  // Remember it on this phone ("My requests"). A cookie failure must not lose the request.
  try {
    await rememberMyRequest(property.publicSlug, reference);
  } catch (error) {
    console.error("[request] could not remember the reference", error);
  }

  redirect(`/p/${property.publicSlug}/requests/${reference}?sent=1`);
}
