import "server-only";
import { and, asc, count, desc, eq } from "drizzle-orm";
import type { Database } from "@/db/client";
import { properties, serviceRequests, services } from "@/db/schema";
import type { PropertyFormData, ServiceFormData } from "@/lib/catalog-input";
import { newPublicSlug } from "@/lib/codes";

/**
 * Admin catalogue management (properties & services). Every function is scoped by
 * organizationId, which callers take from the authenticated actor, never from input.
 *
 * The public slug (QR URL) is generated once at creation and is never updated, so
 * printed welcome cards keep working for the lifetime of the property.
 */

const UNIQUE_VIOLATION = "23505";
const isUniqueViolation = (e: unknown) => {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === UNIQUE_VIOLATION || err?.cause?.code === UNIQUE_VIOLATION;
};
const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

/**
 * Explicit allow-lists of writable columns. Never spread caller objects into the
 * database: extra keys (e.g. publicSlug, organizationId) must not be writable even if
 * a future caller passes them.
 */
function propertyColumns(d: PropertyFormData) {
  return {
    name: d.name,
    neighborhood: d.neighborhood,
    status: d.status,
    welcome: d.welcome,
    wifiSsid: d.wifiSsid,
    wifiPassword: d.wifiPassword,
    checkinTime: d.checkinTime,
    checkoutTime: d.checkoutTime,
    bedrooms: d.bedrooms,
    maxGuests: d.maxGuests,
    supportWhatsapp: d.supportWhatsapp,
    coverImage: d.coverImage,
    gallery: d.gallery,
    guide: d.guide,
  };
}

function serviceColumns(d: ServiceFormData) {
  return {
    category: d.category,
    provider: d.provider,
    title: d.title,
    summary: d.summary,
    description: d.description,
    inclusions: d.inclusions,
    image: d.image,
    priceUnit: d.priceUnit,
    priceFromMinor: d.priceFromMinor,
    discountBps: d.discountBps,
    marginBps: d.marginBps,
    status: d.status,
    featured: d.featured,
    sortOrder: d.sortOrder,
    attributes: d.attributes,
  };
}

// ─── Properties ───────────────────────────────────────────────────────────

export async function listPropertiesForAdmin(db: Database, organizationId: string) {
  const rows = await db
    .select({
      id: properties.id,
      name: properties.name,
      neighborhood: properties.neighborhood,
      status: properties.status,
      publicSlug: properties.publicSlug,
      coverImage: properties.coverImage,
      updatedAt: properties.updatedAt,
      requests: count(serviceRequests.id),
    })
    .from(properties)
    .leftJoin(serviceRequests, eq(serviceRequests.propertyId, properties.id))
    .where(eq(properties.organizationId, organizationId))
    .groupBy(properties.id)
    .orderBy(asc(properties.status), asc(properties.name));
  return rows;
}

export async function getPropertyForAdmin(db: Database, organizationId: string, id: string) {
  if (!isUuid(id)) return null;
  const [row] = await db
    .select()
    .from(properties)
    .where(and(eq(properties.id, id), eq(properties.organizationId, organizationId)))
    .limit(1);
  return row ?? null;
}

export async function createProperty(db: Database, organizationId: string, data: PropertyFormData): Promise<{ id: string; publicSlug: string }> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const [row] = await db
        .insert(properties)
        .values({ ...propertyColumns(data), organizationId, publicSlug: newPublicSlug() })
        .returning({ id: properties.id, publicSlug: properties.publicSlug });
      return row!;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error; // astronomically rare slug collision → retry
    }
  }
  throw new Error("Could not allocate a unique public slug");
}

/** Updates a property. `publicSlug` and `organizationId` are deliberately not updatable. */
export async function updateProperty(db: Database, organizationId: string, id: string, data: PropertyFormData): Promise<boolean> {
  if (!isUuid(id)) return false;
  const [row] = await db
    .update(properties)
    .set({ ...propertyColumns(data), updatedAt: new Date() })
    .where(and(eq(properties.id, id), eq(properties.organizationId, organizationId)))
    .returning({ id: properties.id });
  return Boolean(row);
}

// ─── Services ─────────────────────────────────────────────────────────────

export async function listServicesForAdmin(db: Database, organizationId: string) {
  return db
    .select({
      id: services.id,
      category: services.category,
      title: services.title,
      provider: services.provider,
      image: services.image,
      priceFromMinor: services.priceFromMinor,
      priceUnit: services.priceUnit,
      discountBps: services.discountBps,
      marginBps: services.marginBps,
      status: services.status,
      featured: services.featured,
      sortOrder: services.sortOrder,
      updatedAt: services.updatedAt,
    })
    .from(services)
    .where(eq(services.organizationId, organizationId))
    .orderBy(asc(services.category), desc(services.featured), asc(services.sortOrder), asc(services.createdAt));
}

export async function getServiceForAdmin(db: Database, organizationId: string, id: string) {
  if (!isUuid(id)) return null;
  const [row] = await db
    .select()
    .from(services)
    .where(and(eq(services.id, id), eq(services.organizationId, organizationId)))
    .limit(1);
  return row ?? null;
}

export async function createService(db: Database, organizationId: string, data: ServiceFormData): Promise<{ id: string }> {
  const [row] = await db
    .insert(services)
    .values({ ...serviceColumns(data), organizationId })
    .returning({ id: services.id });
  return row!;
}

export async function updateService(db: Database, organizationId: string, id: string, data: ServiceFormData): Promise<boolean> {
  if (!isUuid(id)) return false;
  const [row] = await db
    .update(services)
    .set({ ...serviceColumns(data), updatedAt: new Date() })
    .where(and(eq(services.id, id), eq(services.organizationId, organizationId)))
    .returning({ id: services.id });
  return Boolean(row);
}

/** Publishes or hides a service. Writes the requested status and nothing else. */
export async function setServiceStatus(db: Database, organizationId: string, id: string, status: ServiceFormData["status"]): Promise<boolean> {
  if (!isUuid(id)) return false;
  const [row] = await db
    .update(services)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(services.id, id), eq(services.organizationId, organizationId)))
    .returning({ id: services.id });
  return Boolean(row);
}
