import { describe, expect, it } from "vitest";
import { serviceCategory } from "@/db/schema";
import {
  CATEGORY_HEADING,
  CATEGORY_LABEL,
  CONSULTATION_BY_DEFAULT,
  HEALTHCARE_CATEGORIES,
  SERVICE_CATEGORIES,
  categoryLabel,
  isConsultation,
  isHealthcare,
  matchesFilter,
  mixedOrder,
  parseCategoryFilter,
} from "@/lib/categories";
import { REQUEST_FIELDS } from "@/lib/request-input";
import { SERVICES } from "../../scripts/seed-data";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

describe("service categories", () => {
  it("the database enum keeps the original values first (new values are only appended)", () => {
    expect(serviceCategory.enumValues.slice(0, 4)).toEqual(["car_rental", "activity", "transfer", "home_service"]);
    expect(serviceCategory.enumValues).toEqual([...SERVICE_CATEGORIES]);
  });

  it("every category has admin labels, guest translations and request rules", () => {
    for (const c of SERVICE_CATEGORIES) {
      expect(CATEGORY_LABEL[c]).toBeTruthy();
      expect(CATEGORY_HEADING[c]).toBeTruthy();
      expect(REQUEST_FIELDS[c]).toBeDefined();
      expect((fr.categories as Record<string, string>)[c]).toBeTruthy();
      expect((en.categories as Record<string, string>)[c]).toBeTruthy();
    }
  });

  it("groups the three medical categories, which default to a consultation; beauty is separate", () => {
    expect(HEALTHCARE_CATEGORIES).toEqual(["health", "dental", "medical_aesthetics"]);
    expect(isHealthcare("dental")).toBe(true);
    expect(isHealthcare("beauty")).toBe(false);
    expect(isHealthcare("car_rental")).toBe(false);
    expect(CONSULTATION_BY_DEFAULT).not.toContain("beauty");
    expect(CONSULTATION_BY_DEFAULT.every((c) => isHealthcare(c))).toBe(true);
  });

  it("reads the catalogue filter from the URL: a category, the group, or nothing", () => {
    expect(parseCategoryFilter("dental")).toBe("dental");
    expect(parseCategoryFilter("healthcare")).toBe("healthcare");
    for (const bad of [undefined, "", "surgery", "health_beauty", ["dental", "beauty"]]) expect(parseCategoryFilter(bad)).toBeNull();
  });

  it("the group filter matches its three categories only", () => {
    expect(SERVICE_CATEGORIES.filter((c) => matchesFilter(c, "healthcare"))).toEqual([...HEALTHCARE_CATEGORIES]);
    expect(SERVICE_CATEGORIES.filter((c) => matchesFilter(c, "beauty"))).toEqual(["beauty"]);
    expect(SERVICE_CATEGORIES.every((c) => matchesFilter(c, null))).toBe(true);
  });

  it("mixes the whole catalogue: cars first, then no two neighbours of the same type", () => {
    const published = SERVICES.filter((s) => !("status" in s && s.status === "draft"));
    const mixed = mixedOrder(published);
    expect(new Set(mixed)).toEqual(new Set(published));
    expect(mixed).toHaveLength(published.length);
    expect(mixed.map((s) => s.category === "car_rental")).toEqual(mixed.map((_, i) => i < 2));
    const type = (c: (typeof SERVICE_CATEGORIES)[number]) => (isHealthcare(c) ? "healthcare" : c === "transfer" || c === "home_service" ? "stay" : c);
    const rest = mixed.slice(2).map((s) => type(s.category));
    rest.slice(1).forEach((t, i) => expect(t).not.toBe(rest[i]));
    expect(mixedOrder(published)).toEqual(mixed); // fixed, not random
  });

  it("every category has a message placeholder in the request form", () => {
    for (const c of SERVICE_CATEGORIES) {
      expect((fr.request as Record<string, unknown>)[`notesPlaceholder_${c}`]).toBeTruthy();
      expect((en.request as Record<string, unknown>)[`notesPlaceholder_${c}`]).toBeTruthy();
    }
  });

  it("labels unknown database values as they are", () => {
    expect(categoryLabel("activity")).toBe("Activity");
    expect(categoryLabel("activity", true)).toBe("Activities & excursions");
    expect(categoryLabel("something_new")).toBe("something_new");
  });

  it("a consultation needs an explicit true flag", () => {
    expect(isConsultation({ consultation: true })).toBe(true);
    expect(isConsultation({ consultation: "true" })).toBe(false);
    expect(isConsultation({})).toBe(false);
    expect(isConsultation(null)).toBe(false);
  });
});
