import { describe, expect, it } from "vitest";
import { MAX_TRANSACTION_MINOR, assertMinorAmount, formatMad, madToMinor } from "@/lib/money";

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
