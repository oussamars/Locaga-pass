import "server-only";
import { cache } from "react";
import { getDb } from "@/db/client";
import { formatMad } from "@/lib/money";
import { whatsappLink } from "@/lib/whatsapp";
import { getPublishedPropertyBySlug, getPublishedService, listPublishedServices, type GuestService } from "@/server/guest";

/*
 * Per-request loaders for the guest pages. React `cache` dedupes calls made by the
 * layout, the page and generateMetadata during the same request (one DB query each).
 */
export const loadProperty = cache((slug: string) => getPublishedPropertyBySlug(getDb(), slug));
export const loadServices = cache((organizationId: string) => listPublishedServices(getDb(), organizationId));
export const loadService = cache((organizationId: string, serviceId: string) => getPublishedService(getDb(), organizationId, serviceId));

/** "380 MAD", or null when the price is "on request". */
export function priceText(service: Pick<GuestService, "priceFromMinor" | "priceUnit">): string | null {
  if (service.priceUnit === "on_request" || service.priceFromMinor === null) return null;
  return formatMad(service.priceFromMinor, { cents: false });
}

export function safeWhatsappLink(phone: string, message: string): string {
  try {
    return whatsappLink(phone, message);
  } catch {
    return "#"; // misconfigured number: keep the page usable rather than crash
  }
}

export type Fact = { key: string; text: string };

type FactTranslator = (key: "durationHours" | "seats" | "gearbox_manual" | "gearbox_automatic" | "airConditioning" | "pickup", values?: { count: number }) => string;

/** Short facts shown as chips on cards and detail pages, from the service's attributes. */
export function serviceFacts(service: Pick<GuestService, "attributes" | "category">, t: FactTranslator): Fact[] {
  const a = service.attributes;
  const facts: Fact[] = [];
  if (typeof a.durationHours === "number") facts.push({ key: "duration", text: t("durationHours", { count: a.durationHours }) });
  if (typeof a.seats === "number") facts.push({ key: "seats", text: t("seats", { count: a.seats }) });
  if (a.gearbox === "manual" || a.gearbox === "automatic") facts.push({ key: "gearbox", text: t(`gearbox_${a.gearbox}`) });
  if (a.airConditioning === true) facts.push({ key: "ac", text: t("airConditioning") });
  if (service.category === "activity") facts.push({ key: "pickup", text: t("pickup") });
  return facts;
}
