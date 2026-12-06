import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PROPERTIES, SERVICES } from "../../scripts/seed-data";

/** Every image referenced by the demo seed must exist in /public, or guests see broken photos. */
const imagePaths = [
  ...PROPERTIES.flatMap((p) => [p.coverImage, ...p.gallery]),
  ...SERVICES.map((s) => s.image),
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
});
