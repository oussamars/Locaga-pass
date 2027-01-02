import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/db/client";
import { mapSearchUrl, type LocalPlaceFormData } from "@/lib/local-places";
import { createLocalPlace, deleteLocalPlace, getLocalPlaceForAdmin, listLocalPlacesForAdmin, listPublishedLocalPlaces, updateLocalPlace } from "@/server/local-places";
import { createTenant, deleteTenant, hasDatabase, testDb, type Tenant } from "./fixtures";

const placeData = (over: Partial<LocalPlaceFormData> = {}): LocalPlaceFormData => ({
  category: "beach",
  name: "Plage test",
  description: { fr: "Sable fin.", en: "Fine sand." },
  area: "Agadir",
  mapUrl: mapSearchUrl("Plage test"),
  image: "/demo/agadir-beach.jpg",
  status: "published",
  sortOrder: 0,
  ...over,
});

describe.skipIf(!hasDatabase)("local guide (integration)", () => {
  let db: Database;
  let a: Tenant;
  let b: Tenant;

  beforeAll(async () => {
    db = testDb();
    [a, b] = await Promise.all([createTenant(db), createTenant(db)]);
  });
  afterAll(async () => {
    await Promise.all([deleteTenant(db, a.org.id), deleteTenant(db, b.org.id)]);
    await db.$client.end();
  });

  const guestIds = async (orgId: string) => (await listPublishedLocalPlaces(db, orgId)).map((p) => p.id);

  it("guests see a place only while it is published, and only guest fields", async () => {
    const { id } = await createLocalPlace(db, a.org.id, placeData({ status: "draft" }));
    expect(await guestIds(a.org.id)).not.toContain(id);
    expect((await listLocalPlacesForAdmin(db, a.org.id)).map((p) => p.id)).toContain(id);

    expect(await updateLocalPlace(db, a.org.id, id, placeData())).toBe(true);
    const shown = (await listPublishedLocalPlaces(db, a.org.id)).find((p) => p.id === id)!;
    expect(Object.keys(shown).sort()).toEqual(["area", "category", "description", "id", "image", "mapUrl", "name"]);

    await updateLocalPlace(db, a.org.id, id, placeData({ status: "draft" }));
    expect(await guestIds(a.org.id)).not.toContain(id);
  });

  it("isolates organizations for read, update and delete", async () => {
    const { id } = await createLocalPlace(db, a.org.id, placeData());
    expect(await guestIds(b.org.id)).not.toContain(id);
    expect((await listLocalPlacesForAdmin(db, b.org.id)).map((p) => p.id)).not.toContain(id);
    expect(await getLocalPlaceForAdmin(db, b.org.id, id)).toBeNull();
    expect(await updateLocalPlace(db, b.org.id, id, placeData({ name: "Hacked" }))).toBe(false);
    expect(await deleteLocalPlace(db, b.org.id, id)).toBe(false);
    expect((await getLocalPlaceForAdmin(db, a.org.id, id))?.name).toBe("Plage test");
  });

  it("ignores columns outside the allow-list", async () => {
    const sneaky = { ...placeData(), organizationId: b.org.id, id: "00000000-0000-4000-8000-000000000001" } as LocalPlaceFormData;
    const { id } = await createLocalPlace(db, a.org.id, sneaky);
    expect(id).not.toBe("00000000-0000-4000-8000-000000000001");
    await updateLocalPlace(db, a.org.id, id, sneaky);
    expect((await getLocalPlaceForAdmin(db, a.org.id, id))?.organizationId).toBe(a.org.id);
  });

  it("deletes a place once; malformed ids are refused without reaching the database", async () => {
    const { id } = await createLocalPlace(db, a.org.id, placeData());
    expect(await deleteLocalPlace(db, a.org.id, id)).toBe(true);
    expect(await deleteLocalPlace(db, a.org.id, id)).toBe(false);
    expect(await getLocalPlaceForAdmin(db, a.org.id, "nope")).toBeNull();
    expect(await updateLocalPlace(db, a.org.id, "nope", placeData())).toBe(false);
    expect(await deleteLocalPlace(db, a.org.id, "nope")).toBe(false);
  });

  it("orders by category, then display order", async () => {
    for (const p of await listLocalPlacesForAdmin(db, b.org.id)) await deleteLocalPlace(db, b.org.id, p.id);
    await createLocalPlace(db, b.org.id, placeData({ category: "supermarket", name: "S" }));
    await createLocalPlace(db, b.org.id, placeData({ name: "B2", sortOrder: 2 }));
    await createLocalPlace(db, b.org.id, placeData({ name: "B1", sortOrder: 1 }));
    await createLocalPlace(db, b.org.id, placeData({ category: "restaurant", name: "R", sortOrder: 9 }));
    expect((await listPublishedLocalPlaces(db, b.org.id)).map((p) => p.name)).toEqual(["R", "B1", "B2", "S"]);
  });
});
