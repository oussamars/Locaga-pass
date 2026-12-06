import { describe, expect, it } from "vitest";
import { localized, localizedList, matchAcceptLanguage, negotiateLocale } from "@/i18n/locale";

describe("matchAcceptLanguage", () => {
  it.each([
    ["en-GB,en;q=0.9,fr;q=0.8", "en"],
    ["fr-FR,fr;q=0.9,en;q=0.8", "fr"],
    ["de-DE,de;q=0.9,en;q=0.5", "en"], // German phone → English is the best supported fallback
    ["ar-MA,fr;q=0.7", "fr"], // Moroccan Arabic phone with French as second language
    ["fr;q=0.4,en;q=0.6", "en"], // respects q weights, not order
    ["es-ES", null],
    ["", null],
    [null, null],
    ["en;q=0", null], // q=0 means "not acceptable"
  ])("%j → %s", (header, expected) => {
    expect(matchAcceptLanguage(header)).toBe(expected);
  });
});

describe("negotiateLocale", () => {
  it("prefers an explicit cookie choice over the phone language", () => {
    expect(negotiateLocale("en", "fr-FR")).toBe("en");
  });
  it("ignores invalid cookie values", () => {
    expect(negotiateLocale("xx", "en-US")).toBe("en");
  });
  it("defaults to French", () => {
    expect(negotiateLocale(undefined, "es-ES")).toBe("fr");
    expect(negotiateLocale(undefined, null)).toBe("fr");
  });
});

describe("localized content", () => {
  it("picks the right language and falls back to French when a translation is empty", () => {
    expect(localized({ fr: "Bonjour", en: "Hello" }, "en")).toBe("Hello");
    expect(localized({ fr: "Bonjour", en: "" }, "en")).toBe("Bonjour");
    expect(localizedList({ fr: ["a"], en: [] }, "en")).toEqual(["a"]);
    expect(localizedList({ fr: ["a"], en: ["b"] }, "en")).toEqual(["b"]);
  });
});
