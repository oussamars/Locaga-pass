import { describe, expect, it } from "vitest";
import { MAX_DISCOUNT_BPS, MAX_MARGIN_BPS, MAX_TRANSACTION_MINOR, applyDiscount, marginAmount, assertMinorAmount, formatMad, formatPercent, madToMinor, percentToBps } from "@/lib/money";

describe("assertMinorAmount", () => {
  it("accepts positive integer centimes", () => {
    expect(() => assertMinorAmount(45_000)).not.toThrow();
    expect(() => assertMinorAmount(MAX_TRANSACTION_MINOR)).not.toThrow();
  });
  it("accepts zero only when allowed", () => {
    expect(() => assertMinorAmount(0)).toThrow();
    expect(() => assertMinorAmount(0, { allowZero: true })).not.toThrow();
  });
  it.each([
    ["negative", -100],
    ["non-integer", 100.5],
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["above the maximum", MAX_TRANSACTION_MINOR + 1],
  ])("rejects a %s amount", (_label, amount) => {
    expect(() => assertMinorAmount(amount)).toThrow();
  });
});

describe("madToMinor", () => {
  it("converts MAD strings to minor units without floating-point drift", () => {
    expect(madToMinor("500")).toBe(50_000);
    expect(madToMinor("0.1")).toBe(10);
    expect(madToMinor("19.99")).toBe(1_999);
    expect(madToMinor(" 1 250,50 ")).toBe(125_050); // French input
  });
  it.each(["", "abc", "-5", "1.234", "1e3"])("rejects %j", (input) => {
    expect(() => madToMinor(input)).toThrow();
  });
});

describe("formatMad", () => {
  const nbsp = (s: string) => s.replaceAll(" ", " "); // amounts use non-breaking spaces
  it("formats minor units as MAD", () => {
    expect(formatMad(45_000)).toBe(nbsp("450,00 MAD"));
    expect(formatMad(110_000, { cents: false })).toBe(nbsp("1 100 MAD"));
    expect(formatMad(123_456_789)).toBe(nbsp("1 234 567,89 MAD"));
    expect(formatMad(0)).toBe(nbsp("0,00 MAD"));
  });
});

describe("LOCAGA discount", () => {
  it("applies a percentage with the discount rounded half-up to the centime", () => {
    expect(applyDiscount(38_000, 1_000)).toBe(34_200); // 380 → 342 MAD (−10 %)
    expect(applyDiscount(30_000, 1_500)).toBe(25_500); // 300 → 255 MAD (−15 %)
    expect(applyDiscount(55_000, 1_500)).toBe(46_750); // 550 → 467,50 MAD
    expect(applyDiscount(333, 1_500)).toBe(283); // discount 49,95 c → 50 c
    expect(applyDiscount(38_000, 0)).toBe(38_000);
    expect(applyDiscount(0, 1_000)).toBe(0);
  });
  it("refuses out-of-range or non-integer discounts and amounts", () => {
    for (const bad of [-1, MAX_DISCOUNT_BPS + 1, 10.5, Number.NaN]) expect(() => applyDiscount(10_000, bad), String(bad)).toThrow(RangeError);
    expect(() => applyDiscount(-100, 1_000)).toThrow(RangeError);
  });
  it("parses staff-typed percentages into basis points with string arithmetic", () => {
    expect(percentToBps("10")).toBe(1_000);
    expect(percentToBps("12,5")).toBe(1_250);
    expect(percentToBps(" 15 % ")).toBe(1_500);
    expect(percentToBps("0.01")).toBe(1);
    expect(percentToBps("")).toBe(0);
    for (const bad of ["50.01", "60", "-5", "abc", "10.123", "1e1"]) expect(() => percentToBps(bad), bad).toThrow(RangeError);
  });
  it("accepts up to 100 % when the caller raises the ceiling (margins)", () => {
    expect(percentToBps("100", MAX_MARGIN_BPS)).toBe(10_000);
    expect(percentToBps("60", MAX_MARGIN_BPS)).toBe(6_000);
    for (const bad of ["100.01", "150"]) expect(() => percentToBps(bad, MAX_MARGIN_BPS), bad).toThrow(RangeError);
  });
  it("formats percentages the French way", () => {
    expect(formatPercent(1_000)).toBe("10\u00a0%");
    expect(formatPercent(1_250)).toBe("12,5\u00a0%");
    expect(formatPercent(1_205)).toBe("12,05\u00a0%");
  });
});

describe("LOCAGA margin", () => {
  it("is the share of the amount paid that LOCAGA keeps, rounded half-up to the centime", () => {
    expect(marginAmount(180_000, 2_000)).toBe(36_000); // 1 800 MAD at 20 % → 360 MAD
    expect(marginAmount(46_750, 1_500)).toBe(7_013); // 7 012,5 c → 7 013 c
    expect(marginAmount(333, 2_000)).toBe(67); // 66,6 c → 67 c
    expect(marginAmount(50_000, 10_000)).toBe(50_000); // LOCAGA's own service: 100 %
    expect(marginAmount(50_000, 0)).toBe(0);
  });
  it("refuses margins outside 0–100 % and invalid amounts", () => {
    for (const bad of [-1, MAX_MARGIN_BPS + 1, 12.5, Number.NaN]) expect(() => marginAmount(10_000, bad), String(bad)).toThrow(RangeError);
    expect(() => marginAmount(-1, 1_000)).toThrow(RangeError);
  });
});
