import { describe, expect, it } from "vitest";
import { MAD_CENTIMES_PER_UNIT, approxUnits, formatApprox, isCurrency, parseCurrency } from "@/lib/currency";
import { MAX_TRANSACTION_MINOR } from "@/lib/money";

const NB = "\u00a0";
const { EUR, USD } = MAD_CENTIMES_PER_UNIT;

describe("parseCurrency (cookie value)", () => {
  it("keeps the known currencies", () => {
    expect(["MAD", "EUR", "USD"].map(parseCurrency)).toEqual(["MAD", "EUR", "USD"]);
  });
  it.each([undefined, null, "", "eur", "GBP", "EUR ", "__proto__", 1])("falls back to MAD for %j", (value) => {
    expect(isCurrency(value)).toBe(false);
    expect(parseCurrency(value)).toBe("MAD");
  });
});

describe("approxUnits", () => {
  it("rates are integer centimes", () => {
    expect(Number.isSafeInteger(EUR) && Number.isSafeInteger(USD)).toBe(true);
  });
  it("rounds half-up to whole units", () => {
    expect(approxUnits(10 * EUR, "EUR")).toBe(10);
    expect(approxUnits(10 * EUR + Math.floor(EUR / 2), "EUR")).toBe(10);
    expect(approxUnits(10 * EUR + Math.ceil(EUR / 2), "EUR")).toBe(11);
  });
  it("never shows less than 1", () => {
    expect(approxUnits(1, "EUR")).toBe(1);
    expect(approxUnits(100, "USD")).toBe(1);
  });
  it("has nothing to show for MAD, zero, negative or non-integer amounts", () => {
    expect(approxUnits(34_200, "MAD")).toBeNull();
    for (const bad of [0, -100, 10.5, Number.NaN, Number.POSITIVE_INFINITY]) expect(approxUnits(bad, "EUR")).toBeNull();
  });
  it.each([MAX_TRANSACTION_MINOR, 2_147_483_647, Number.MAX_SAFE_INTEGER])("matches exact BigInt arithmetic for %d", (minor) => {
    for (const currency of ["EUR", "USD"] as const) {
      const rate = BigInt(MAD_CENTIMES_PER_UNIT[currency]);
      expect(approxUnits(minor, currency)).toBe(Number((BigInt(minor) * 2n + rate) / (rate * 2n)));
    }
  });
});

describe("formatApprox", () => {
  it("returns null in MAD, whatever the language", () => {
    expect(formatApprox(34_200, "MAD", "fr")).toBeNull();
    expect(formatApprox(34_200, "MAD", "en")).toBeNull();
  });
  it("formats for French and English", () => {
    expect(formatApprox(32 * EUR, "EUR", "fr")).toBe(`≈${NB}32${NB}€`);
    expect(formatApprox(32 * EUR, "EUR", "en")).toBe(`≈${NB}€32`);
    expect(formatApprox(35 * USD, "USD", "fr")).toBe(`≈${NB}35${NB}$US`);
    expect(formatApprox(35 * USD, "USD", "en")).toBe(`≈${NB}$35`);
  });
  it("groups thousands and never contains a breaking space", () => {
    expect(formatApprox(1_234_567 * USD, "USD", "en")).toBe(`≈${NB}$1,234,567`);
    expect(formatApprox(1_234 * EUR, "EUR", "fr")).toBe(`≈${NB}1${NB}234${NB}€`);
    expect(formatApprox(1_234 * EUR, "EUR", "fr")).not.toContain(" ");
  });
});
