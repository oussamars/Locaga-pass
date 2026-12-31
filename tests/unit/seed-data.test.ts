import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HEALTH_BEAUTY_SERVICES, MARGIN_BPS_BY_CATEGORY, PROPERTIES, SERVICES } from "../../scripts/seed-data";
import { CONSULTATION_BY_DEFAULT, BEAUTY_COVER, HEALTHCARE_COVER, SERVICE_CATEGORIES, isHealthcare } from "../../src/lib/categories";

/** Every image referenced by the demo seed must exist in /public, or guests see broken photos. */
const imagePaths = [
  ...PROPERTIES.flatMap((p) => [p.coverImage, ...p.gallery]),
  ...SERVICES.map((s) => s.image),
  HEALTHCARE_COVER,
  BEAUTY_COVER,
].filter((p): p is string => typeof p === "string");

describe("demo seed data", () => {
  it.each(imagePaths.map((p) => [p]))("image %s exists in public/", (imagePath) => {
    expect(existsSync(path.join(process.cwd(), "public", imagePath))).toBe(true);
  });

  it("uses stable, unique public slugs", () => {
    const slugs = PROPERTIES.map((p) => p.publicSlug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]{10}$/);
  });

  it("has at least one draft property and one draft service (to prove they stay hidden)", () => {
    expect(PROPERTIES.some((p) => p.status === "draft")).toBe(true);
    expect(SERVICES.some((s) => s.status === "draft")).toBe(true);
  });

  it("has exactly 6 healthcare and 4 beauty services, all fictional partners (demo)", () => {
    expect(HEALTH_BEAUTY_SERVICES).toHaveLength(10);
    const count = (c: string) => HEALTH_BEAUTY_SERVICES.filter((s) => s.category === c).length;
    expect([count("health"), count("dental"), count("medical_aesthetics"), count("beauty")]).toEqual([1, 3, 2, 4]);
    for (const s of HEALTH_BEAUTY_SERVICES) {
      expect(isHealthcare(s.category) || s.category === "beauty").toBe(true);
      expect(s.image, `${s.key} needs a photo`).toBeTruthy();
      expect(s.provider).toMatch(/partenaire \(démo\)$/);
      // Discounts never exceed the current maximum (15 %), so the home headline doesn't change.
      expect(s.discountBps ?? 0).toBeLessThanOrEqual(1_500);
    }
  });

  it("every healthcare service is a consultation request; beauty is a normal booking", () => {
    const consultation = HEALTH_BEAUTY_SERVICES.filter((s) => (s.attributes as Record<string, unknown>)?.consultation === true).map((s) => s.key);
    expect(consultation).toEqual(["gp", "veneers", "whitening", "implants", "hair-transplant", "rhinoplasty"]);
    for (const key of consultation) {
      const s = HEALTH_BEAUTY_SERVICES.find((x) => x.key === key)!;
      expect(CONSULTATION_BY_DEFAULT).toContain(s.category);
    }
  });

  it("every category has a LOCAGA margin; healthcare and beauty between 10 and 15 %", () => {
    for (const c of SERVICE_CATEGORIES) expect(MARGIN_BPS_BY_CATEGORY[c]).toBeGreaterThanOrEqual(0);
    for (const c of ["health", "dental", "medical_aesthetics", "beauty"] as const) {
      expect(MARGIN_BPS_BY_CATEGORY[c]).toBeGreaterThanOrEqual(1_000);
      expect(MARGIN_BPS_BY_CATEGORY[c]).toBeLessThanOrEqual(1_500);
    }
  });
});
