import "server-only";
import { and, asc, eq } from "drizzle-orm";
import type { Database } from "@/db/client";
import { localPlaces } from "@/db/schema";
import type { LocalPlaceFormData } from "@/lib/local-places";

/**
 * Local guide: LOCAGA's recommended places. Every function is scoped by organizationId,
 * which callers take from the authenticated actor (admin) or the loaded property (guest).
 */

const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

/** Explicit allow-list of writable columns (see catalog.ts): never spread caller objects. */
function placeColumns(d: LocalPlaceFormData) {
  return {
    category: d.category,
    name: d.name,
    description: d.description,
    area: d.area,
    mapUrl: d.mapUrl,
    image: d.image,
    status: d.status,
    sortOrder: d.sortOrder,
  };
}

// Postgres sorts an enum by its declaration order, which is the display order of the categories.
const displayOrder = [asc(localPlaces.category), asc(localPlaces.sortOrder), asc(localPlaces.name)];

/** Guest read: published places only, and only the fields guests see. */
export async function listPublishedLocalPlaces(db: Database, organizationId: string) {
  return db
    .select({
      id: localPlaces.id,
      category: localPlaces.category,
      name: localPlaces.name,
      description: localPlaces.description,
      area: localPlaces.area,
      mapUrl: localPlaces.mapUrl,
      image: localPlaces.image,
    })
    .from(localPlaces)
    .where(and(eq(localPlaces.organizationId, organizationId), eq(localPlaces.status, "published")))
    .orderBy(...displayOrder);
}

export async function listLocalPlacesForAdmin(db: Database, organizationId: string) {
  return db
    .select({
      id: localPlaces.id,
      category: localPlaces.category,
      name: localPlaces.name,
      area: localPlaces.area,
      status: localPlaces.status,
      sortOrder: localPlaces.sortOrder,
    })
    .from(localPlaces)
    .where(eq(localPlaces.organizationId, organizationId))
    .orderBy(...displayOrder);
}

export async function getLocalPlaceForAdmin(db: Database, organizationId: string, id: string) {
  if (!isUuid(id)) return null;
  const [row] = await db
    .select()
    .from(localPlaces)
    .where(and(eq(localPlaces.id, id), eq(localPlaces.organizationId, organizationId)))
    .limit(1);
  return row ?? null;
}

export async function createLocalPlace(db: Database, organizationId: string, data: LocalPlaceFormData): Promise<{ id: string }> {
  const [row] = await db
    .insert(localPlaces)
    .values({ ...placeColumns(data), organizationId })
    .returning({ id: localPlaces.id });
  return row!;
}

export async function updateLocalPlace(db: Database, organizationId: string, id: string, data: LocalPlaceFormData): Promise<boolean> {
  if (!isUuid(id)) return false;
  const [row] = await db
    .update(localPlaces)
    .set({ ...placeColumns(data), updatedAt: new Date() })
    .where(and(eq(localPlaces.id, id), eq(localPlaces.organizationId, organizationId)))
    .returning({ id: localPlaces.id });
  return Boolean(row);
}

export async function deleteLocalPlace(db: Database, organizationId: string, id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  const [row] = await db
    .delete(localPlaces)
    .where(and(eq(localPlaces.id, id), eq(localPlaces.organizationId, organizationId)))
    .returning({ id: localPlaces.id });
  return Boolean(row);
}
