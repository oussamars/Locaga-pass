import "server-only";
import { cache } from "react";
import { getDb } from "@/db/client";
import { applyDiscount, formatMad } from "@/lib/money";
import { whatsappLink } from "@/lib/whatsapp";
import { getPublishedPropertyBySlug, getPublishedService, listPublishedServices, type GuestService } from "@/server/guest";

/*
 * Per-request loaders for the guest pages. React `cache` dedupes calls made by the
 * layout, the page and generateMetadata during the same request (one DB query each).
 */
export const loadProperty = cache((slug: string) => getPublishedPropertyBySlug(getDb(), slug));
export const loadServices = cache((organizationId: string) => listPublishedServices(getDb(), organizationId));
export const loadService = cache((organizationId: string, serviceId: string) => getPublishedService(getDb(), organizationId, serviceId));

const mad = (minor: number) => formatMad(minor, { cents: minor % 100 !== 0 }); // "342 MAD", "323,50 MAD"

/** Price the guest pays in centimes (after any LOCAGA discount), or null when "on request". */
export function guestPriceMinor(service: Pick<GuestService, "priceFromMinor" | "priceUnit" | "discountBps">): number | null {
  if (service.priceUnit === "on_request" || service.priceFromMinor === null) return null;
  return applyDiscount(service.priceFromMinor, service.discountBps);
}

/** The same price as text: "342 MAD". */
export function priceText(service: Pick<GuestService, "priceFromMinor" | "priceUnit" | "discountBps">): string | null {
  const minor = guestPriceMinor(service);
  return minor === null ? null : mad(minor);
}

/** Normal price, shown struck through — only when a discount applies. */
export function listPriceText(service: Pick<GuestService, "priceFromMinor" | "priceUnit" | "discountBps">): string | null {
  if (service.discountBps <= 0 || service.priceUnit === "on_request" || service.priceFromMinor === null) return null;
  return mad(service.priceFromMinor);
}

/** "10" / "12,5" (FR) or "12.5" (EN): the number inside the discount badge. */
export function percentNumber(bps: number, locale: string): string {
  return new Intl.NumberFormat(locale === "en" ? "en-GB" : "fr-FR", { maximumFractionDigits: 2 }).format(bps / 100);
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
