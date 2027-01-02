import { describe, expect, it } from "vitest";
import { isAppointmentSummary } from "@/lib/appointment";
import { isConsultation, isHealthcare } from "@/lib/categories";
import { requestFieldsFor } from "@/lib/request-input";
import { MARGIN_BPS_BY_CATEGORY, SERVICES } from "../../scripts/seed-data";
import { seedHistory } from "../../scripts/seed-history";

/*
 * The demo figures depend on when the seed runs (day of the week, time of day). Runs the
 * generator in memory for a week of start times, so a reseed on demo day holds no surprise.
 */
const DAY = 86_400_000;
type Row = { reference?: string; serviceId: string; status: string; notes: string | null; createdAt: Date; finalAmountMinor: number | null; marginBps: number | null; guestPhone: string; startDate: string; endDate: string | null; preferredTime: string | null; transferDirection: string | null; flightNumber: string | null; flightTime: string | null };
type Args = Parameters<typeof seedHistory>;

const services = SERVICES.map(({ key, ...s }) => ({ status: "published", discountBps: 0, marginBps: MARGIN_BPS_BY_CATEGORY[s.category], ...s, id: key }));
const serviceOf = (r: Row) => services.find((s) => s.id === r.serviceId)!;

async function generate(now: number): Promise<Row[]> {
  const rows: Row[] = [];
  const tx = { insert: () => ({ values: async (batch: Row[]) => void rows.push(...batch) }) };
  await seedHistory(tx as unknown as Args[0], {
    organizationId: "org",
    properties: [
      { id: "ocean", weight: 1 },
      { id: "terrace", weight: 0.6 },
    ],
    services: services as unknown as Args[1]["services"],
    now,
  });
  return rows.filter((r) => r.reference);
}

const BASE = Date.UTC(2027, 0, 4); // a Monday
const starts = [0, 1, 2, 3, 4, 5, 6].flatMap((d) => [9, 18].map((h) => BASE + d * DAY + h * 3_600_000));

describe("demo history", () => {
  it.each(starts)("30-day figures stay in the agreed range (start %d)", async (now) => {
    const all = await generate(now);
    const recent = all.filter((r) => r.createdAt.getTime() >= now - (now % DAY) - 29 * DAY);
    const completed = recent.filter((r) => r.status === "completed");
    expect(recent.length).toBeGreaterThanOrEqual(66);
    expect(recent.length).toBeLessThanOrEqual(82);
    expect(completed.length).toBeGreaterThanOrEqual(48);
    expect(completed.length).toBeLessThanOrEqual(60);

    const share = (rows: Row[], test: (r: Row) => boolean) => rows.filter(test).length / rows.length;
    expect(share(all, (r) => serviceOf(r).category === "car_rental")).toBeCloseTo(0.35, 1);
    expect(share(all, (r) => isHealthcare(serviceOf(r).category) || serviceOf(r).category === "beauty")).toBeCloseTo(0.15, 1);
    // Expensive procedures must not dominate the sales figure.
    expect(completed.filter((r) => (serviceOf(r).priceFromMinor ?? 0) >= 250_000).length).toBeLessThanOrEqual(2);
  });

  it("is repeatable, uses fictional phone numbers, and only consultations carry an appointment line", async () => {
    const now = starts[3]!;
    const [a, b] = await Promise.all([generate(now), generate(now)]);
    const facts = (rows: Row[]) => rows.map((r) => [r.reference, r.serviceId, r.status, r.finalAmountMinor, r.notes, r.endDate, r.preferredTime, r.flightNumber, r.flightTime]);
    expect(facts(a)).toEqual(facts(b));
    for (const r of a) {
      expect(r.guestPhone).toMatch(/^\+447700900\d{3}$/);
      expect(isAppointmentSummary(r.notes)).toBe(isConsultation(serviceOf(r).attributes as Record<string, unknown>));
      expect(typeof r.marginBps === "number").toBe(r.status === "completed"); // open requests have no margin yet
    }
    expect(a.some((r) => isAppointmentSummary(r.notes))).toBe(true);
  });

  it("fills the same fields as the request form: return dates, preferred times and flights", async () => {
    const all = (await Promise.all(starts.map(generate))).flat();
    for (const r of all) {
      const s = serviceOf(r);
      expect(r.endDate !== null, s.id).toBe(requestFieldsFor(s.category).endDate);
      if (r.endDate) expect(r.endDate > r.startDate).toBe(true);
      if (s.category === "activity") expect(["morning", "afternoon", "evening"]).toContain(r.preferredTime);
      else expect(r.preferredTime).toBeNull();
      if (s.category === "transfer") {
        expect(["arrival", "departure"]).toContain(r.transferDirection);
        expect(r.flightNumber).toMatch(/^ZZ\d{3}$/); // made-up airline code
        expect(r.flightTime).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/); // same rule as the database
      } else expect([r.transferDirection, r.flightNumber, r.flightTime]).toEqual([null, null, null]);
    }
    const ids = new Set(all.map((r) => r.serviceId));
    for (const id of ["camel", "transfer"]) expect(ids).toContain(id);
  });
});
