import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/db/client";
import { analyticsEvents, serviceRequests, services } from "@/db/schema";
import { getDashboard } from "@/server/analytics";
import { createTenant, deleteTenant, hasDatabase, testDb, type Tenant } from "./fixtures";

/*
 * Fixture with hand-computed expectations. "Today" is fixed at 2026-06-15 (Agadir).
 * 7-day period = Jun 09–15; previous period = Jun 02–08.
 * (In June 2026 Africa/Casablanca is UTC+1 per tzdata, so 23:30 UTC on Jun 14 = 00:30 local Jun 15.)
 */
const TODAY = "2026-06-15";
const t = (fr: string) => ({ fr, en: fr });
const at = (iso: string) => new Date(iso);

describe.skipIf(!hasDatabase)("analytics dashboard (integration, fixed fixture)", () => {
  let db: Database;
  let tenant: Tenant;
  let other: Tenant;

  beforeAll(async () => {
    db = testDb();
    [tenant, other] = await Promise.all([createTenant(db), createTenant(db)]);
    const org = tenant.org.id;
    const prop = tenant.property.id;
    const [activity, car] = await db
      .insert(services)
      .values([
        { organizationId: org, category: "activity", title: t("Quad"), summary: t("s"), description: t("d"), priceFromMinor: 55_000, priceUnit: "per_person", status: "published", marginBps: 2_000 },
        { organizationId: org, category: "car_rental", title: t("SUV"), summary: t("s"), description: t("d"), priceFromMinor: 65_000, priceUnit: "per_day", status: "published" },
      ])
      .returning({ id: services.id });

    const [A, B, D, E] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
    const pv = (session: string, iso: string) => ({ organizationId: org, propertyId: prop, type: "page_view" as const, anonSessionId: session, createdAt: at(iso) });
    await db.insert(analyticsEvents).values([
      pv(A, "2026-06-15T09:00:00Z"),
      pv(A, "2026-06-15T10:00:00Z"), // same visitor twice → counted once
      pv(B, "2026-06-14T12:00:00Z"),
      pv(E, "2026-06-14T23:30:00Z"), // = Jun 15 00:30 in Agadir
      pv(D, "2026-06-05T12:00:00Z"), // previous period
      pv(randomUUID(), "2026-05-01T12:00:00Z"), // outside both periods
      { organizationId: org, propertyId: prop, type: "service_view" as const, serviceId: activity!.id, anonSessionId: A, createdAt: at("2026-06-15T09:05:00Z") },
    ]);
    // Another organization's data must never leak in.
    await db.insert(analyticsEvents).values({ organizationId: other.org.id, propertyId: other.property.id, type: "page_view", anonSessionId: randomUUID(), createdAt: at("2026-06-15T09:00:00Z") });

    const req = (over: Partial<typeof serviceRequests.$inferInsert>) => ({
      reference: `REQ-${randomUUID().slice(0, 6).toUpperCase()}`,
      organizationId: org,
      propertyId: prop,
      serviceId: activity!.id,
      guestName: "Test",
      guestPhone: "+33600000000",
      startDate: "2026-06-20",
      ...over,
    });
    await db.insert(serviceRequests).values([
      // margin snapshot 25 % on the request wins over the service's current 20 % → earns 30_000
      req({ createdAt: at("2026-06-15T08:00:00Z"), status: "completed", finalAmountMinor: 120_000, marginBps: 2_500, confirmedAt: at("2026-06-15T08:30:00Z"), completedAt: at("2026-06-15T15:00:00Z") }),
      // no snapshot (completed before margins existed) → service margin 20 %: 333 × 20 % = 66.6 → 67 (half-up)
      req({ createdAt: at("2026-06-12T08:00:00Z"), status: "completed", finalAmountMinor: 333, confirmedAt: at("2026-06-12T08:30:00Z"), completedAt: at("2026-06-12T15:00:00Z") }),
      req({ createdAt: at("2026-06-14T08:00:00Z"), status: "confirmed", confirmedAt: at("2026-06-14T09:00:00Z") }),
      req({ createdAt: at("2026-06-10T08:00:00Z"), status: "rejected", closedAt: at("2026-06-10T09:00:00Z") }),
      // created in the previous period, completed in the current one → its sale counts NOW.
      // The SUV has no margin set → excluded from earnings, reported as "margin not set".
      req({ serviceId: car!.id, createdAt: at("2026-06-05T08:00:00Z"), status: "completed", finalAmountMinor: 50_000, completedAt: at("2026-06-09T10:00:00Z") }),
    ]);
  });

  afterAll(async () => {
    await Promise.all([deleteTenant(db, tenant.org.id), deleteTenant(db, other.org.id)]);
    await db.$client.end();
  });

  it("computes the current 7-day KPIs", async () => {
    const d = await getDashboard(db, tenant.org.id, 7, TODAY);
    expect(d.range).toEqual({ days: 7, from: "2026-06-09", to: "2026-06-15" });
    expect(d.current).toEqual({
      visitors: 3,
      serviceViewers: 1,
      requests: 4,
      confirmed: 3,
      completed: 2,
      salesMinor: 170_333,
      earningsMinor: 30_067,
      unmarginedSalesMinor: 50_000,
      unmarginedCompleted: 1,
    });
  });

  it("computes the previous period for comparison", async () => {
    const d = await getDashboard(db, tenant.org.id, 7, TODAY);
    expect(d.previous).toEqual({ visitors: 1, serviceViewers: 0, requests: 1, confirmed: 1, completed: 1, salesMinor: 0, earningsMinor: 0, unmarginedSalesMinor: 0, unmarginedCompleted: 0 });
  });

  it("builds one point per Agadir calendar day, including empty days", async () => {
    const d = await getDashboard(db, tenant.org.id, 7, TODAY);
    expect(d.daily.map((p) => p.day)).toEqual(["2026-06-09", "2026-06-10", "2026-06-11", "2026-06-12", "2026-06-13", "2026-06-14", "2026-06-15"]);
    expect(d.daily.at(-1)).toEqual({ day: "2026-06-15", visitors: 2, requests: 1, salesMinor: 120_000, earningsMinor: 30_000 }); // A + E (00:30 local)
    expect(d.daily.find((p) => p.day === "2026-06-14")).toEqual({ day: "2026-06-14", visitors: 1, requests: 1, salesMinor: 0, earningsMinor: 0 });
    expect(d.daily.find((p) => p.day === "2026-06-12")).toEqual({ day: "2026-06-12", visitors: 0, requests: 1, salesMinor: 333, earningsMinor: 67 });
    expect(d.daily[0]).toEqual({ day: "2026-06-09", visitors: 0, requests: 0, salesMinor: 50_000, earningsMinor: 0 });
  });

  it("breaks sales down by category, property and service", async () => {
    const d = await getDashboard(db, tenant.org.id, 7, TODAY);
    expect(d.byCategory).toEqual([
      { key: "activity", label: "activity", salesMinor: 120_333, completed: 2, requests: 4, earningsMinor: 30_067, marginedSalesMinor: 120_333, unmarginedSalesMinor: 0 },
      { key: "car_rental", label: "car_rental", salesMinor: 50_000, completed: 1, requests: 0, earningsMinor: 0, marginedSalesMinor: 0, unmarginedSalesMinor: 50_000 },
    ]);
    expect(d.byProperty).toEqual([
      { key: tenant.property.id, label: "Test property", salesMinor: 170_333, completed: 3, requests: 4, earningsMinor: 30_067, marginedSalesMinor: 120_333, unmarginedSalesMinor: 50_000 },
    ]);
    expect(d.topServices[0]).toMatchObject({ label: { fr: "Quad", en: "Quad" }, salesMinor: 120_333 });
  });

  it("lists earnings per service, highest first, including services without a margin", async () => {
    const d = await getDashboard(db, tenant.org.id, 7, TODAY);
    expect(d.earningsByService.map((r) => [r.label, r.earningsMinor, r.unmarginedSalesMinor])).toEqual([
      [{ fr: "Quad", en: "Quad" }, 30_067, 0],
      [{ fr: "SUV", en: "SUV" }, 0, 50_000],
    ]);
  });

  it("a 30-day period includes the older activity", async () => {
    const d = await getDashboard(db, tenant.org.id, 30, TODAY);
    expect(d.daily).toHaveLength(30);
    expect(d.current).toMatchObject({ visitors: 4, requests: 5, completed: 3, salesMinor: 170_333, earningsMinor: 30_067 });
  });

  it("never mixes in another organization's data", async () => {
    const d = await getDashboard(db, other.org.id, 7, TODAY);
    expect(d.current).toEqual({ visitors: 1, serviceViewers: 0, requests: 0, confirmed: 0, completed: 0, salesMinor: 0, earningsMinor: 0, unmarginedSalesMinor: 0, unmarginedCompleted: 0 });
  });
});
