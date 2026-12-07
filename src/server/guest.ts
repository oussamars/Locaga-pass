import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import type { Database } from "@/db/client";
import { properties, services } from "@/db/schema";

/**
 * Public (unauthenticated) reads for the guest portal.
 *
 * Rules
 * - Only `published` properties and services are ever returned. Draft/archived → null,
 *   which pages turn into the same 404 as an unknown slug (no information leak).
 * - Only fields meant for guests are selected (explicit column lists, no `select *`).
 * - Services are scoped to the property's organization.
 */

const SLUG_PATTERN = /^[a-z0-9]{6,32}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const guestPropertyColumns = {
  id: properties.id,
  organizationId: properties.organizationId,
  publicSlug: properties.publicSlug,
  name: properties.name,
  neighborhood: properties.neighborhood,
  coverImage: properties.coverImage,
  gallery: properties.gallery,
  welcome: properties.welcome,
  wifiSsid: properties.wifiSsid,
  wifiPassword: properties.wifiPassword,
  checkinTime: properties.checkinTime,
  checkoutTime: properties.checkoutTime,
  bedrooms: properties.bedrooms,
  maxGuests: properties.maxGuests,
  guide: properties.guide,
  supportWhatsapp: properties.supportWhatsapp,
};

const guestServiceColumns = {
  id: services.id,
  category: services.category,
  title: services.title,
  summary: services.summary,
  description: services.description,
  inclusions: services.inclusions,
  image: services.image,
  priceFromMinor: services.priceFromMinor,
  priceUnit: services.priceUnit,
  discountBps: services.discountBps,
  currency: services.currency,
  attributes: services.attributes,
  provider: services.provider,
  featured: services.featured,
};

export type GuestProperty = NonNullable<Awaited<ReturnType<typeof getPublishedPropertyBySlug>>>;
export type GuestService = Awaited<ReturnType<typeof listPublishedServices>>[number];

export async function getPublishedPropertyBySlug(db: Database, slug: string) {
  if (!SLUG_PATTERN.test(slug)) return null; // junk input never reaches the database
  const [row] = await db
    .select(guestPropertyColumns)
    .from(properties)
    .where(and(eq(properties.publicSlug, slug), eq(properties.status, "published")))
    .limit(1);
  return row ?? null;
}

export async function listPublishedServices(db: Database, organizationId: string) {
  return db
    .select(guestServiceColumns)
    .from(services)
    .where(and(eq(services.organizationId, organizationId), eq(services.status, "published")))
    .orderBy(desc(services.featured), asc(services.sortOrder), asc(services.createdAt));
}

export async function getPublishedService(db: Database, organizationId: string, serviceId: string) {
  if (!UUID_PATTERN.test(serviceId)) return null;
  const [row] = await db
    .select(guestServiceColumns)
    .from(services)
    .where(and(eq(services.id, serviceId), eq(services.organizationId, organizationId), eq(services.status, "published")))
    .limit(1);
  return row ?? null;
}
