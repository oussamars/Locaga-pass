import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/db/client";
import type { PropertyFormData, ServiceFormData } from "@/lib/catalog-input";
import {
  createProperty,
  createService,
  getPropertyForAdmin,
  getServiceForAdmin,
  listPropertiesForAdmin,
  listServicesForAdmin,
  setServiceStatus,
  updateProperty,
  updateService,
} from "@/server/catalog";
import { getPublishedPropertyBySlug, getPublishedService } from "@/server/guest";
import { createTenant, deleteTenant, hasDatabase, testDb, type Tenant } from "./fixtures";

const t = (fr: string) => ({ fr, en: fr });
const propertyData = (over: Partial<PropertyFormData> = {}): PropertyFormData => ({
  name: "Riad Test",
  neighborhood: "Talborjt",
  status: "draft",
  welcome: t("Bienvenue"),
  wifiSsid: "Riad-WiFi",
  wifiPassword: "pass-1234",
  checkinTime: "14:00",
  checkoutTime: "11:00",
  bedrooms: 1,
  maxGuests: 2,
  supportWhatsapp: "+212665663351",
  coverImage: "/demo/property-marina-living.jpg",
  gallery: [],
  guide: { houseRules: { fr: [], en: [] }, checkoutSteps: { fr: [], en: [] }, parking: t(""), appliances: { fr: [], en: [] }, contacts: [] },
  ...over,
});
const serviceData = (over: Partial<ServiceFormData> = {}): ServiceFormData => ({
  category: "activity",
  provider: "AgadirVisit",
  title: t("Hammam"),
  summary: t("2 h"),
  description: t("Détente"),
  inclusions: { fr: [], en: [] },
  image: null,
  priceUnit: "per_person",
  priceFromMinor: 25_000,
  discountBps: 0,
  marginBps: null,
  status: "draft",
  featured: false,
  sortOrder: 0,
  attributes: {},
  ...over,
});

describe.skipIf(!hasDatabase)("admin catalogue (integration)", () => {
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

  it("a new property gets an unguessable slug and stays hidden until published", async () => {
    const { id, publicSlug } = await createProperty(db, a.org.id, propertyData());
    expect(publicSlug).toMatch(/^[2-9a-hjkmnp-z]{10}$/);
    expect(await getPublishedPropertyBySlug(db, publicSlug)).toBeNull(); // draft

    expect(await updateProperty(db, a.org.id, id, propertyData({ status: "published", name: "Riad Publié" }))).toBe(true);
    expect((await getPublishedPropertyBySlug(db, publicSlug))?.name).toBe("Riad Publié");

    await updateProperty(db, a.org.id, id, propertyData({ status: "archived" }));
    expect(await getPublishedPropertyBySlug(db, publicSlug)).toBeNull(); // archived → 404 for guests
  });

  it("updates never change the QR slug", async () => {
    const { id, publicSlug } = await createProperty(db, a.org.id, propertyData());
    const sneaky = { ...propertyData(), publicSlug: "hijacked01" } as PropertyFormData;
    await updateProperty(db, a.org.id, id, sneaky);
    expect((await getPropertyForAdmin(db, a.org.id, id))?.publicSlug).toBe(publicSlug);
  });

  it("isolates organizations for properties", async () => {
    const { id } = await createProperty(db, a.org.id, propertyData());
    expect(await getPropertyForAdmin(db, b.org.id, id)).toBeNull();
    expect(await updateProperty(db, b.org.id, id, propertyData({ name: "Hacked" }))).toBe(false);
    expect((await getPropertyForAdmin(db, a.org.id, id))?.name).toBe("Riad Test");
    expect((await listPropertiesForAdmin(db, b.org.id)).some((p) => p.id === id)).toBe(false);
  });

  it("services: create as draft, publish to make them visible to guests, isolated per org", async () => {
    const { id } = await createService(db, a.org.id, serviceData());
    expect(await getPublishedService(db, a.org.id, id)).toBeNull();
    await updateService(db, a.org.id, id, serviceData({ status: "published", featured: true }));
    expect((await getPublishedService(db, a.org.id, id))?.featured).toBe(true);

    expect(await updateService(db, b.org.id, id, serviceData({ title: t("Hacked") }))).toBe(false);
    expect(await getServiceForAdmin(db, b.org.id, id)).toBeNull();
    expect((await listServicesForAdmin(db, a.org.id)).map((s) => s.id)).toContain(id);
  });

  it("publish / hide changes only the status, and asking twice for the same state is harmless", async () => {
    const { id } = await createService(db, a.org.id, serviceData({ discountBps: 1_500, marginBps: 1_000, featured: true, sortOrder: 7 }));
    const before = (await getServiceForAdmin(db, a.org.id, id))!;

    expect(await setServiceStatus(db, a.org.id, id, "published")).toBe(true);
    expect(await setServiceStatus(db, a.org.id, id, "published")).toBe(true);
    const published = (await getServiceForAdmin(db, a.org.id, id))!;
    expect(published).toEqual({ ...before, status: "published", updatedAt: published.updatedAt });
    expect(published.updatedAt).not.toEqual(before.updatedAt); // (not ">": creation time comes from the database's clock)
    expect(await getPublishedService(db, a.org.id, id)).not.toBeNull();

    expect(await setServiceStatus(db, a.org.id, id, "draft")).toBe(true);
    expect(await getPublishedService(db, a.org.id, id)).toBeNull();
  });

  it("publish / hide can't touch another organization's service, an unknown one or a malformed id", async () => {
    const { id } = await createService(db, a.org.id, serviceData({ status: "published" }));
    const before = await getServiceForAdmin(db, a.org.id, id);
    expect(await setServiceStatus(db, b.org.id, id, "draft")).toBe(false);
    expect(await getServiceForAdmin(db, a.org.id, id)).toEqual(before);
    expect(await setServiceStatus(db, a.org.id, "00000000-0000-4000-8000-000000000000", "draft")).toBe(false);
    expect(await setServiceStatus(db, a.org.id, "not-a-uuid", "draft")).toBe(false);
  });

  it("Health & Beauty: a dental consultation service can be created, published, recategorised and unpublished", async () => {
    const dental = serviceData({ category: "dental", priceUnit: "flat", priceFromMinor: 200_000, attributes: { consultation: true }, marginBps: 1_500 });
    const { id } = await createService(db, a.org.id, dental);
    expect(await getPublishedService(db, a.org.id, id)).toBeNull();

    await updateService(db, a.org.id, id, { ...dental, status: "published" });
    const shown = await getPublishedService(db, a.org.id, id);
    expect(shown).toMatchObject({ category: "dental", attributes: { consultation: true } });

    await updateService(db, a.org.id, id, { ...dental, status: "published", category: "beauty", attributes: {} });
    expect((await getServiceForAdmin(db, a.org.id, id))?.category).toBe("beauty");

    await updateService(db, a.org.id, id, { ...dental, status: "draft" });
    expect(await getPublishedService(db, a.org.id, id)).toBeNull();
  });

  it("stores the LOCAGA discount set by staff and shows it to guests; refuses more than 50 %", async () => {
    const { id } = await createService(db, a.org.id, serviceData({ status: "published", discountBps: 1_500 }));
    expect((await getPublishedService(db, a.org.id, id))?.discountBps).toBe(1_500);
    expect((await listServicesForAdmin(db, a.org.id)).find((s) => s.id === id)?.discountBps).toBe(1_500);
    await updateService(db, a.org.id, id, serviceData({ status: "published", discountBps: 0 }));
    expect((await getPublishedService(db, a.org.id, id))?.discountBps).toBe(0);
    await expect(createService(db, a.org.id, serviceData({ discountBps: 5_001 }))).rejects.toThrow();
  });

  it("the database refuses a priced service without a price", async () => {
    await expect(createService(db, a.org.id, serviceData({ priceFromMinor: null, priceUnit: "per_person" }))).rejects.toThrow();
  });
});
