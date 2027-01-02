import { describe, expect, it } from "vitest";
import { addDays, daysBetween, estimateBreakdown, estimateMinor, isIsoDate, normalizeFlightNumber, normalizePhone, todayIn, validateRequestInput } from "@/lib/request-input";

const TODAY = "2026-12-07";
const base = { guestName: "Sara Martin", guestPhone: "+33 6 12 34 56 78", startDate: "2026-12-10" };

const flight = { transferDirection: "arrival", flightNumber: "AT430", flightTime: "14:30" };
const NO_TIME = { preferredTime: null, transferDirection: null, flightNumber: null, flightTime: null };

describe("date helpers", () => {
  it("validates real calendar dates only", () => {
    expect(isIsoDate("2026-12-31")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("10/12/2026")).toBe(false);
  });
  it("counts days and adds days in UTC", () => {
    expect(daysBetween("2026-12-14", "2026-12-16")).toBe(2);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("computes 'today' in the given time zone, not the server's", () => {
    // Asia/Tokyo is a fixed UTC+9 zone: 20:00 UTC on Dec 6 is already Dec 7 there.
    // (Morocco's own offset changes over the year per tzdata, so it isn't used as the fixture.)
    expect(todayIn("Asia/Tokyo", new Date("2026-12-06T20:00:00Z"))).toBe("2026-12-07");
    expect(todayIn("UTC", new Date("2026-12-06T20:00:00Z"))).toBe("2026-12-06");
  });
  it("normalizes phone numbers", () => {
    expect(normalizePhone(" +212 665-66 33 51 ")).toBe("+212665663351");
    expect(normalizePhone("06 12 34 56 78")).toBe("0612345678");
  });
});

describe("validateRequestInput", () => {
  it("accepts a valid activity request and normalizes values", () => {
    const r = validateRequestInput({ ...base, participants: "2", preferredTime: "morning", guestEmail: " Sara@Example.COM ", notes: "  " }, "activity", TODAY);
    expect(r).toEqual({
      ok: true,
      data: { guestName: "Sara Martin", guestPhone: "+33612345678", guestEmail: "sara@example.com", startDate: "2026-12-10", endDate: null, participants: 2, notes: null, ...NO_TIME, preferredTime: "morning" },
    });
  });

  it("requires a return date for car rentals and ignores participants", () => {
    expect(validateRequestInput({ ...base, participants: "4" }, "car_rental", TODAY)).toEqual({ ok: false, errors: { endDate: "required" } });
    const ok = validateRequestInput({ ...base, endDate: "2026-12-13", participants: "4" }, "car_rental", TODAY);
    expect(ok.ok && ok.data).toMatchObject({ endDate: "2026-12-13", participants: null });
  });

  it("Health & Beauty: medical categories take no participants; beauty takes 1 to 6 people", () => {
    for (const c of ["health", "dental", "medical_aesthetics"] as const) {
      const r = validateRequestInput({ ...base, participants: "3" }, c, TODAY);
      expect(r.ok && r.data).toMatchObject({ endDate: null, participants: null });
    }
    expect(validateRequestInput({ ...base, participants: "2" }, "beauty", TODAY).ok).toBe(true);
    expect(validateRequestInput({ ...base, participants: "7" }, "beauty", TODAY)).toEqual({ ok: false, errors: { participants: "participantsInvalid" } });
  });

  it("ignores fields a category doesn't use (no end date for activities)", () => {
    const r = validateRequestInput({ ...base, participants: "1", preferredTime: "evening", endDate: "1999-01-01" }, "activity", TODAY);
    expect(r.ok && r.data.endDate).toBeNull();
  });

  it.each([
    [{ startDate: "2026-12-06" }, "activity", "startDate", "dateInPast"],
    [{ startDate: "2028-01-01" }, "activity", "startDate", "dateTooFar"],
    [{ startDate: "2026-02-30" }, "activity", "startDate", "dateInvalid"],
    [{ endDate: "2026-12-09" }, "car_rental", "endDate", "endBeforeStart"],
    [{ endDate: "2027-03-01" }, "car_rental", "endDate", "rentalTooLong"],
    [{ participants: "0" }, "activity", "participants", "participantsInvalid"],
    [{ participants: "21" }, "activity", "participants", "participantsInvalid"],
    [{ participants: "9" }, "transfer", "participants", "participantsInvalid"],
    [{ participants: "2.5" }, "activity", "participants", "participantsInvalid"],
    [{ guestPhone: "123" }, "home_service", "guestPhone", "phoneInvalid"],
    [{ guestPhone: "" }, "home_service", "guestPhone", "required"],
    [{ guestName: " " }, "home_service", "guestName", "required"],
    [{ guestName: "x".repeat(81) }, "home_service", "guestName", "nameInvalid"],
    [{ guestEmail: "not-an-email" }, "home_service", "guestEmail", "emailInvalid"],
    [{ notes: "x".repeat(501) }, "home_service", "notes", "notesTooLong"],
    [{ preferredTime: "" }, "activity", "preferredTime", "required"],
    [{ preferredTime: "midnight" }, "activity", "preferredTime", "required"],
    [{ transferDirection: "" }, "transfer", "transferDirection", "required"],
    [{ transferDirection: "sideways" }, "transfer", "transferDirection", "required"],
    [{ flightTime: "" }, "transfer", "flightTime", "required"],
    [{ flightTime: "24:00" }, "transfer", "flightTime", "timeInvalid"],
    [{ flightTime: "14:60" }, "transfer", "flightTime", "timeInvalid"],
    [{ flightTime: "9:30" }, "transfer", "flightTime", "timeInvalid"],
    [{ flightTime: "14:30:00" }, "transfer", "flightTime", "timeInvalid"],
    [{ flightTime: "2 pm" }, "transfer", "flightTime", "timeInvalid"],
  ] as const)("%j for %s → %s: %s", (override, category, field, code) => {
    const values = { ...base, participants: "2", endDate: "2026-12-12", ...flight, preferredTime: "morning", ...override };
    const r = validateRequestInput(values, category, TODAY);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toEqual({ [field]: code });
  });

  it("accepts a same-day request (today)", () => {
    expect(validateRequestInput({ ...base, startDate: TODAY }, "home_service", TODAY).ok).toBe(true);
  });

  it("never reads a price from the form", () => {
    const r = validateRequestInput({ ...base, participants: "1", preferredTime: "evening", estimatedAmountMinor: "1", price: "0" }, "activity", TODAY);
    expect(r.ok && r.data).not.toHaveProperty("estimatedAmountMinor");
    expect(r.ok && r.data).not.toHaveProperty("price");
  });
});

describe("time fields", () => {
  it("airport transfers: direction and time are kept, the flight number is normalized and optional", () => {
    const transfer = { ...base, ...flight, participants: "2" };
    for (const transferDirection of ["arrival", "departure"]) {
      const r = validateRequestInput({ ...transfer, transferDirection, flightNumber: " at 430 ", flightTime: " 23:59 " }, "transfer", TODAY);
      expect(r).toMatchObject({ ok: true, data: { transferDirection, flightNumber: "AT430", flightTime: "23:59", preferredTime: null } });
    }
    for (const flightNumber of ["", "   ", undefined]) {
      expect(validateRequestInput({ ...transfer, flightNumber }, "transfer", TODAY)).toMatchObject({ ok: true, data: { flightNumber: null } });
    }
  });

  it.each(["AT430", "U24512", "3O125", "RAM430", "BA2490A", "AT-430", "fr 1"])("accepts the flight number %s", (flightNumber) => {
    const r = validateRequestInput({ ...base, ...flight, participants: "1", flightNumber }, "transfer", TODAY);
    expect(r.ok && r.data.flightNumber).toBe(normalizeFlightNumber(flightNumber));
  });

  it.each(["430", "A4", "12345", "AT", "AT43000", "TRAIN 9", "AT430; DROP", "ÀT430"])("refuses the flight number %s", (flightNumber) => {
    expect(validateRequestInput({ ...base, ...flight, participants: "1", flightNumber }, "transfer", TODAY)).toEqual({ ok: false, errors: { flightNumber: "flightNumberInvalid" } });
  });

  it("drops time fields a service doesn't ask for, even invalid ones", () => {
    const all = { ...base, participants: "2", endDate: "2026-12-12", preferredTime: "nonsense", transferDirection: "x", flightNumber: "???", flightTime: "99:99" };
    for (const category of ["car_rental", "home_service", "beauty"] as const) {
      expect(validateRequestInput(all, category, TODAY), category).toMatchObject({ ok: true, data: NO_TIME });
    }
    expect(validateRequestInput({ ...all, preferredTime: "morning" }, "activity", TODAY)).toMatchObject({ ok: true, data: { ...NO_TIME, preferredTime: "morning" } });
    expect(validateRequestInput({ ...all, ...flight }, "transfer", TODAY)).toMatchObject({ ok: true, data: { ...NO_TIME, ...flight } });
  });

  it("a category or price unit sent by the form changes nothing", () => {
    expect(validateRequestInput({ ...base, category: "home_service", priceUnit: "on_request" }, "car_rental", TODAY)).toEqual({ ok: false, errors: { endDate: "required" } });
  });
});

describe("estimateMinor (server-side, from the catalogue)", () => {
  const input = { startDate: "2026-12-14", endDate: null, participants: null };
  it("multiplies per-person prices by participants", () => {
    expect(estimateMinor({ priceFromMinor: 38_000, priceUnit: "per_person" }, { ...input, participants: 3 })).toBe(114_000);
  });
  it("multiplies per-day prices by rental days (minimum 1)", () => {
    expect(estimateMinor({ priceFromMinor: 30_000, priceUnit: "per_day" }, { ...input, endDate: "2026-12-17" })).toBe(90_000);
    expect(estimateMinor({ priceFromMinor: 30_000, priceUnit: "per_day" }, { ...input, endDate: "2026-12-14" })).toBe(30_000);
  });
  it("uses the unit price for trips and flat services, none on request", () => {
    expect(estimateMinor({ priceFromMinor: 35_000, priceUnit: "per_trip" }, { ...input, participants: 4 })).toBe(35_000);
    expect(estimateMinor({ priceFromMinor: 20_000, priceUnit: "flat" }, input)).toBe(20_000);
    expect(estimateMinor({ priceFromMinor: null, priceUnit: "on_request" }, input)).toBeNull();
  });
  it("applies the LOCAGA discount to the unit price, then multiplies (consistent with the shown unit price)", () => {
    expect(estimateBreakdown({ priceFromMinor: 38_000, priceUnit: "per_person", discountBps: 1_000 }, { ...input, participants: 3 })).toEqual({
      list: 114_000,
      final: 102_600, // 3 × 342 MAD
      discountBps: 1_000,
    });
    expect(estimateMinor({ priceFromMinor: 30_000, priceUnit: "per_day", discountBps: 1_500 }, { ...input, endDate: "2026-12-17" })).toBe(76_500); // 3 × 255
    expect(estimateBreakdown({ priceFromMinor: 38_000, priceUnit: "per_person" }, { ...input, participants: 2 })).toEqual({ list: 76_000, final: 76_000, discountBps: 0 });
    expect(estimateBreakdown({ priceFromMinor: null, priceUnit: "on_request", discountBps: 1_000 }, input)).toBeNull();
  });
});
