import { describe, expect, it } from "vitest";
import {
  MAX_TRANSACTION_MINOR,
  computeRedemption,
  formatMad,
  madToMinor,
  percentOf,
  type CommissionRule,
} from "@/lib/money";

const tenPercent: CommissionRule = { type: "percent", bps: 1000 };

describe("percentOf (half-up rounding on integer centimes)", () => {
  it("computes exact percentages", () => {
    expect(percentOf(50_000, 1000)).toBe(5_000); // 10 % of 500.00
  });
  it("rounds .5 centime up", () => {
    expect(percentOf(5, 1000)).toBe(1); // 10 % of 0.05 = 0.005 → 0.01
    expect(percentOf(4, 1000)).toBe(0); // 0.004 → 0.00
  });
  it("handles 0 % and 100 %", () => {
    expect(percentOf(12_345, 0)).toBe(0);
    expect(percentOf(12_345, 10_000)).toBe(12_345);
  });
});

describe("computeRedemption — reference example from the PRD", () => {
  it("500 MAD bill, 10 % discount, 10 % commission on the discounted amount", () => {
    expect(computeRedemption(50_000, 1000, tenPercent)).toEqual({
      originalMinor: 50_000,
      discountMinor: 5_000, // 50 MAD
      customerPaysMinor: 45_000, // 450 MAD
      commissionMinor: 4_500, // 45 MAD owed to LOCAGA
      merchantNetMinor: 40_500, // 405 MAD kept by merchant
    });
  });
});

describe("computeRedemption — rules", () => {
  it("supports a fixed referral fee", () => {
    const r = computeRedemption(30_000, 1500, { type: "fixed", amountMinor: 2_000 });
    expect(r).toMatchObject({ discountMinor: 4_500, customerPaysMinor: 25_500, commissionMinor: 2_000, merchantNetMinor: 23_500 });
  });

  it("caps a fixed fee at what the customer pays (merchant never goes negative)", () => {
    const r = computeRedemption(1_000, 0, { type: "fixed", amountMinor: 5_000 });
    expect(r.commissionMinor).toBe(1_000);
    expect(r.merchantNetMinor).toBe(0);
  });

  it("keeps the accounting identity on odd amounts", () => {
    for (const amount of [1, 7, 333, 99_999, 123_457]) {
      const r = computeRedemption(amount, 1250, { type: "percent", bps: 777 });
      expect(r.discountMinor + r.customerPaysMinor).toBe(amount);
      expect(r.commissionMinor + r.merchantNetMinor).toBe(r.customerPaysMinor);
      expect(r.merchantNetMinor).toBeGreaterThanOrEqual(0);
    }
  });

  it.each([
    ["zero", 0],
    ["negative", -100],
    ["non-integer", 100.5],
    ["NaN", Number.NaN],
    ["above the maximum", MAX_TRANSACTION_MINOR + 1],
  ])("rejects a %s amount", (_label, amount) => {
    expect(() => computeRedemption(amount, 1000, tenPercent)).toThrow();
  });

  it.each([-1, 10_001, 12.5])("rejects an invalid discount rate %s", (bps) => {
    expect(() => computeRedemption(10_000, bps, tenPercent)).toThrow();
  });

  it("rejects invalid commission rules", () => {
    expect(() => computeRedemption(10_000, 1000, { type: "percent", bps: 20_000 })).toThrow();
    expect(() => computeRedemption(10_000, 1000, { type: "fixed", amountMinor: -1 })).toThrow();
  });
});

describe("conversions and formatting", () => {
  it("converts MAD strings to minor units without floating-point drift", () => {
    expect(madToMinor("500")).toBe(50_000);
    expect(madToMinor("0.1")).toBe(10);
    expect(madToMinor("19.99")).toBe(1_999);
    expect(madToMinor(" 1 250,50 ")).toBe(125_050); // French input
  });
  it.each(["", "abc", "-5", "1.234", "1e3"])("rejects %j", (input) => {
    expect(() => madToMinor(input)).toThrow();
  });
  it("formats minor units as MAD", () => {
    const nbsp = (s: string) => s.replaceAll(" ", "\u00a0"); // amounts use non-breaking spaces
    expect(formatMad(45_000)).toBe(nbsp("450,00 MAD"));
    expect(formatMad(110_000, { cents: false })).toBe(nbsp("1 100 MAD"));
    expect(formatMad(123_456_789)).toBe(nbsp("1 234 567,89 MAD"));
  });
});
