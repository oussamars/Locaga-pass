import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/db/client";
import { requestStatusEvents, serviceRequests, services } from "@/db/schema";
import { validateRequestInput, type RequestInput } from "@/lib/request-input";
import {
  addRequestNote,
  countRequestsByStatus,
  createServiceRequest,
  getPublicRequest,
  getRequestForAdmin,
  listPublicRequests,
  listRequestsForAdmin,
  recentNewRequestTimes,
  transitionRequest,
} from "@/server/requests";
import { createTenant, deleteTenant, hasDatabase, testDb, type Tenant } from "./fixtures";

const t = (fr: string) => ({ fr, en: fr });
const input: RequestInput = {
  guestName: "Sara Martin",
  guestPhone: "+33612345678",
  guestEmail: null,
  startDate: "2026-12-14",
  endDate: null,
  participants: 3,
  notes: null,
  preferredTime: "morning",
  transferDirection: null,
  flightNumber: null,
  flightTime: null,
};

describe.skipIf(!hasDatabase)("service requests (integration)", () => {
  let db: Database;
  let a: Tenant;
  let b: Tenant;
  let camel: { id: string; priceFromMinor: number | null; priceUnit: "per_person"; discountBps: number };
  const staffA = () => ({ organizationId: a.org.id, actorUserId: randomUUID() });

  beforeAll(async () => {
    db = testDb();
    [a, b] = await Promise.all([createTenant(db), createTenant(db)]);
    const [row] = await db
      .insert(services)
      .values({ organizationId: a.org.id, category: "activity", title: t("Dromadaires"), summary: t("s"), description: t("d"), priceFromMinor: 38_000, priceUnit: "per_person", status: "published" })
      .returning({ id: services.id, priceFromMinor: services.priceFromMinor });
    camel = { id: row!.id, priceFromMinor: row!.priceFromMinor, priceUnit: "per_person", discountBps: 0 };
  });

  afterAll(async () => {
    await Promise.all([deleteTenant(db, a.org.id), deleteTenant(db, b.org.id)]);
    await db.$client.end();
  });

  const create = () => createServiceRequest(db, { organizationId: a.org.id, propertyId: a.property.id, service: camel, input, locale: "fr" });

  it("creates a request with a server-computed estimate and a 'new' history event", async () => {
    const { id, reference } = await create();
    expect(reference).toMatch(/^REQ-[2-9A-HJKMNP-Z]{6}$/);
    const [row] = await db.select().from(serviceRequests).where(eq(serviceRequests.id, id));
    expect(row).toMatchObject({ status: "new", estimatedAmountMinor: 3 * 38_000, participants: 3, locale: "fr" });
    const events = await db.select().from(requestStatusEvents).where(eq(requestStatusEvents.requestId, id));
    expect(events).toMatchObject([{ fromStatus: null, toStatus: "new" }]);
  });

  it("exposes a public status without personal data, only on the right property", async () => {
    const { reference } = await create();
    const pub = await getPublicRequest(db, a.property.id, reference.toLowerCase());
    expect(pub).toMatchObject({ reference, status: "new", estimatedAmountMinor: 114_000 });
    expect(JSON.stringify(pub)).not.toContain("Sara");
    expect(JSON.stringify(pub)).not.toContain("+3361");
    expect(await getPublicRequest(db, b.property.id, reference)).toBeNull();
    expect(await getPublicRequest(db, a.property.id, "REQ-XXXXXX")).toBeNull();
  });

  it("stores the preferred time and the flight, for staff and for the guest's own page", async () => {
    const activity = await create();
    expect((await getRequestForAdmin(db, a.org.id, activity.id))?.request).toMatchObject({ preferredTime: "morning", transferDirection: null, flightNumber: null, flightTime: null });

    const [transfer] = await db
      .insert(services)
      .values({ organizationId: a.org.id, category: "transfer", title: t("Transfert"), summary: t("s"), description: t("d"), priceFromMinor: 35_000, priceUnit: "per_trip", status: "published" })
      .returning({ id: services.id });
    const v = validateRequestInput(
      { guestName: "Sara Martin", guestPhone: "+33612345678", startDate: "2026-12-14", participants: "2", transferDirection: "arrival", flightNumber: "at 430", flightTime: "14:30" },
      "transfer",
      "2026-12-10",
    );
    if (!v.ok) throw new Error("expected valid input");
    const { id, reference } = await createServiceRequest(db, { organizationId: a.org.id, propertyId: a.property.id, service: { id: transfer!.id, priceFromMinor: 35_000, priceUnit: "per_trip", discountBps: 0 }, input: v.data, locale: "fr" });
    const flight = { preferredTime: null, transferDirection: "arrival", flightNumber: "AT430", flightTime: "14:30" };
    expect((await getRequestForAdmin(db, a.org.id, id))?.request).toMatchObject(flight);
    expect((await listRequestsForAdmin(db, a.org.id)).find((r) => r.id === id)).toMatchObject(flight);
    expect(await getPublicRequest(db, a.property.id, reference)).toMatchObject(flight);
    expect((await listPublicRequests(db, a.property.id, [reference]))[0]).toMatchObject(flight);

    // The database refuses impossible values even if code had a bug.
    for (const bad of [{ flightTime: "24:00" }, { transferDirection: "sideways" }, { preferredTime: "midnight" }]) {
      await expect(db.update(serviceRequests).set(bad).where(eq(serviceRequests.id, id))).rejects.toThrow();
    }
    await db.delete(serviceRequests).where(eq(serviceRequests.id, id)); // later tests expect activities only
  });

  it("a doctor's appointment goes from request to completion; the public view never shows the notes", async () => {
    const [gp] = await db
      .insert(services)
      .values({ organizationId: a.org.id, category: "health", title: t("Médecin"), summary: t("s"), description: t("d"), priceFromMinor: 30_000, priceUnit: "flat", discountBps: 500, marginBps: 1_000, status: "published", attributes: { consultation: true } })
      .returning({ id: services.id });
    const v = validateRequestInput(
      { guestName: "Sara Martin", guestPhone: "+33612345678", startDate: "2026-12-14", appointmentType: "home_visit", preferredTime: "evening", language: "es", notes: "private symptoms" },
      "health",
      "2026-12-10",
      true,
    );
    if (!v.ok) throw new Error("expected valid input");
    const { id, reference } = await createServiceRequest(db, { organizationId: a.org.id, propertyId: a.property.id, service: { id: gp!.id, priceFromMinor: 30_000, priceUnit: "flat", discountBps: 500 }, input: v.data, locale: "fr" });

    const admin = await getRequestForAdmin(db, a.org.id, id);
    expect(admin?.request).toMatchObject({ notes: "Appointment: Home visit · Preferred time: Evening · Language: Spanish", estimatedAmountMinor: 28_500 });
    const pub = await getPublicRequest(db, a.property.id, reference);
    expect(pub?.isAppointment).toBe(true);
    expect(JSON.stringify(pub)).not.toMatch(/Home visit|symptoms/);

    expect((await transitionRequest(db, staffA(), id, "confirmed")).ok).toBe(true);
    expect((await transitionRequest(db, staffA(), id, "completed", { finalAmountMinor: 35_000 })).ok).toBe(true);
    expect((await getRequestForAdmin(db, a.org.id, id))?.request).toMatchObject({ status: "completed", finalAmountMinor: 35_000, marginBps: 1_000 });

    const ordinary = await create();
    expect((await getPublicRequest(db, a.property.id, ordinary.reference))?.isAppointment).toBe(false);
  });

  it("lists creation times of 'new' requests only, newest first, per organization (live banner)", async () => {
    const older = await create();
    const handled = await create();
    const newest = await create();
    await transitionRequest(db, staffA(), handled.id, "confirmed");
    const times = await recentNewRequestTimes(db, a.org.id);
    const byId = async (id: string) => (await db.select({ c: serviceRequests.createdAt }).from(serviceRequests).where(eq(serviceRequests.id, id)))[0]!.c.toISOString();
    expect(times.indexOf(await byId(newest.id))).toBeLessThan(times.indexOf(await byId(older.id)));
    expect(times).not.toContain(await byId(handled.id));
    expect(await recentNewRequestTimes(db, b.org.id)).not.toContain(await byId(newest.id));
  });

  it("applies the LOCAGA discount server-side and snapshots it on the request", async () => {
    // 10 % on 380 MAD per person, 3 people: 3 × 342 = 1 026 MAD (normal price 1 140 MAD).
    const discounted = await createServiceRequest(db, { organizationId: a.org.id, propertyId: a.property.id, service: { ...camel, discountBps: 1_000 }, input, locale: "fr" });
    const [row] = await db.select().from(serviceRequests).where(eq(serviceRequests.id, discounted.id));
    expect(row).toMatchObject({ estimatedAmountMinor: 102_600, estimatedListAmountMinor: 114_000, discountBps: 1_000 });
    const pub = await getPublicRequest(db, a.property.id, discounted.reference);
    expect(pub).toMatchObject({ estimatedAmountMinor: 102_600, estimatedListAmountMinor: 114_000, discountBps: 1_000 });

    // Without a discount nothing is struck through.
    const plain = await create();
    expect(await getPublicRequest(db, a.property.id, plain.reference)).toMatchObject({ estimatedAmountMinor: 114_000, estimatedListAmountMinor: null, discountBps: 0 });

    // The database refuses impossible discounts even if code had a bug.
    await expect(db.update(serviceRequests).set({ discountBps: 6_000 }).where(eq(serviceRequests.id, plain.id))).rejects.toThrow();
  });

  it("shows the guest the amount paid only once the request is completed", async () => {
    const { id, reference } = await create();
    expect((await getPublicRequest(db, a.property.id, reference))?.paidAmountMinor).toBeNull();
    await transitionRequest(db, staffA(), id, "confirmed");
    expect((await getPublicRequest(db, a.property.id, reference))?.paidAmountMinor).toBeNull();
    await transitionRequest(db, staffA(), id, "completed", { finalAmountMinor: 120_050 });
    const done = await getPublicRequest(db, a.property.id, reference);
    expect(done).toMatchObject({ status: "completed", paidAmountMinor: 120_050, estimatedAmountMinor: 114_000 });
    expect(done).not.toHaveProperty("finalAmountMinor"); // the raw column is never passed through

    const rejected = await create();
    await transitionRequest(db, staffA(), rejected.id, "rejected");
    expect((await getPublicRequest(db, a.property.id, rejected.reference))?.paidAmountMinor).toBeNull();
  });

  it("lists 'my requests' newest first, only for this property, without personal data", async () => {
    const first = await create();
    const second = await create();
    await transitionRequest(db, staffA(), second.id, "confirmed");

    const list = await listPublicRequests(db, a.property.id, [first.reference.toLowerCase(), second.reference, "REQ-XXXXXX", "garbage", second.reference]);
    expect(list.map((r) => [r.reference, r.status])).toEqual([
      [second.reference, "confirmed"],
      [first.reference, "new"],
    ]);
    const json = JSON.stringify(list);
    for (const secret of ["Sara", "+3361", "guestPhone", "guestName", "finalAmount", '"id"']) expect(json).not.toContain(secret);

    // Another property never sees them, even with the right references (e.g. an edited cookie).
    expect(await listPublicRequests(db, b.property.id, [first.reference, second.reference])).toEqual([]);
    expect(await listPublicRequests(db, a.property.id, [])).toEqual([]);
  });

  it("walks new → confirmed → completed with a final amount, recording history", async () => {
    const { id } = await create();
    expect(await transitionRequest(db, staffA(), id, "confirmed")).toEqual({ ok: true, status: "confirmed" });
    expect(await transitionRequest(db, staffA(), id, "completed", { finalAmountMinor: 120_000, note: "Paid on site" })).toEqual({ ok: true, status: "completed" });

    const detail = await getRequestForAdmin(db, a.org.id, id);
    expect(detail?.request).toMatchObject({ status: "completed", finalAmountMinor: 120_000 });
    expect(detail?.request.confirmedAt).toBeInstanceOf(Date);
    expect(detail?.events.map((e) => e.toStatus)).toEqual(["new", "confirmed", "completed"]);
    expect(detail?.events.at(-1)?.note).toBe("Paid on site");
  });

  it("copies the service margin onto the request at completion, so later catalogue edits don't change past earnings", async () => {
    const setMargin = (bps: number | null) => db.update(services).set({ marginBps: bps }).where(eq(services.id, camel.id));
    try {
      // Not set at completion → nothing copied (earnings unknown, never guessed).
      const before = await create();
      await transitionRequest(db, staffA(), before.id, "confirmed");
      await transitionRequest(db, staffA(), before.id, "completed", { finalAmountMinor: 50_000 });
      expect((await getRequestForAdmin(db, a.org.id, before.id))?.request.marginBps).toBeNull();

      await setMargin(2_000);
      const { id } = await create();
      // Not copied before completion.
      await transitionRequest(db, staffA(), id, "confirmed");
      expect((await getRequestForAdmin(db, a.org.id, id))?.request.marginBps).toBeNull();
      await transitionRequest(db, staffA(), id, "completed", { finalAmountMinor: 120_000 });
      expect((await getRequestForAdmin(db, a.org.id, id))?.request.marginBps).toBe(2_000);

      await setMargin(3_000);
      const detail = await getRequestForAdmin(db, a.org.id, id);
      expect(detail?.request.marginBps).toBe(2_000); // the snapshot stays
      expect(detail?.serviceMarginBps).toBe(3_000);
    } finally {
      await setMargin(null);
    }
  });

  it("refuses invalid transitions and incomplete completions", async () => {
    const { id } = await create();
    expect(await transitionRequest(db, staffA(), id, "completed", { finalAmountMinor: 1000 })).toEqual({ ok: false, reason: "invalid_transition" });
    await transitionRequest(db, staffA(), id, "confirmed");
    expect(await transitionRequest(db, staffA(), id, "completed")).toEqual({ ok: false, reason: "amount_required" });
    for (const bad of [0, -100, 10.5, Number.NaN]) {
      expect(await transitionRequest(db, staffA(), id, "completed", { finalAmountMinor: bad })).toEqual({ ok: false, reason: "invalid_amount" });
    }
    expect(await transitionRequest(db, staffA(), id, "rejected")).toEqual({ ok: false, reason: "invalid_transition" });
  });

  it("terminal states stay terminal", async () => {
    const { id } = await create();
    await transitionRequest(db, staffA(), id, "rejected");
    for (const to of ["new", "confirmed", "cancelled", "completed"] as const) {
      const r = await transitionRequest(db, staffA(), id, to, { finalAmountMinor: 1000 });
      expect(r.ok, to).toBe(false);
    }
  });

  it("two staff confirming at the same time → exactly one succeeds", async () => {
    const { id } = await create();
    const results = await Promise.all(Array.from({ length: 6 }, () => transitionRequest(db, staffA(), id, "confirmed")));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok).every((r) => !r.ok && (r.reason === "conflict" || r.reason === "invalid_transition"))).toBe(true);
    const events = await db.select().from(requestStatusEvents).where(eq(requestStatusEvents.requestId, id));
    expect(events.filter((e) => e.toStatus === "confirmed")).toHaveLength(1);
  });

  it("another organization's staff can neither see nor change the request", async () => {
    const { id } = await create();
    const staffB = { organizationId: b.org.id, actorUserId: randomUUID() };
    expect(await transitionRequest(db, staffB, id, "confirmed")).toEqual({ ok: false, reason: "not_found" });
    expect(await getRequestForAdmin(db, b.org.id, id)).toBeNull();
    expect((await listRequestsForAdmin(db, b.org.id)).some((r) => r.id === id)).toBe(false);
  });

  it("lists and counts by status for the inbox", async () => {
    const counts = await countRequestsByStatus(db, a.org.id);
    const total = Object.values(counts).reduce((x, y) => x + y, 0);
    expect(total).toBe((await listRequestsForAdmin(db, a.org.id)).length);
    const open = await listRequestsForAdmin(db, a.org.id, "open");
    expect(open.every((r) => r.status === "new" || r.status === "confirmed")).toBe(true);
    expect(open.length).toBe(counts.new + counts.confirmed);
    expect((await listRequestsForAdmin(db, a.org.id))[0]?.serviceTitle.fr).toBe("Dromadaires");
  });

  it("the database itself rejects a completed request without an amount", async () => {
    const { id } = await create();
    await expect(db.update(serviceRequests).set({ status: "completed" }).where(eq(serviceRequests.id, id))).rejects.toThrow();
  });

  it("adds internal notes without changing the status, scoped to the organization", async () => {
    const { id } = await create();
    expect(await addRequestNote(db, staffA(), id, "  Guest prefers 10 am  ")).toEqual({ ok: true });
    expect(await addRequestNote(db, staffA(), id, "   ")).toEqual({ ok: false, reason: "empty" });
    expect(await addRequestNote(db, { organizationId: b.org.id, actorUserId: randomUUID() }, id, "hack")).toEqual({ ok: false, reason: "not_found" });
    const detail = await getRequestForAdmin(db, a.org.id, id);
    expect(detail?.request.status).toBe("new");
    expect(detail?.events.at(-1)).toMatchObject({ fromStatus: "new", toStatus: "new", note: "Guest prefers 10 am" });
  });
});
