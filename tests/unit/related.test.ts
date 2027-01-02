import { describe, expect, it } from "vitest";
import { isHealthcare } from "@/lib/categories";
import { RELATED_LIMIT, relatedServices } from "@/lib/related";
import { SERVICES } from "../../scripts/seed-data";

const published = SERVICES.filter((s) => s.status !== "draft").map((s) => ({ id: s.key, category: s.category }));
const of = (id: string) => published.find((s) => s.id === id)!;
const categories = (id: string) => relatedServices(of(id), published).map((s) => s.category);

describe("related services", () => {
  it.each(published.map((s) => [s.id]))("%s: 3 different services, never itself, never a medical one", (id) => {
    const related = relatedServices(of(id), published);
    expect(related).toHaveLength(RELATED_LIMIT);
    expect(new Set(related.map((s) => s.id)).size).toBe(RELATED_LIMIT);
    expect(related.map((s) => s.id)).not.toContain(id);
    expect(related.some((s) => isHealthcare(s.category))).toBe(false);
    expect(relatedServices(of(id), published)).toEqual(related); // fixed, not random
  });

  it("suggests complementary services first", () => {
    expect(categories("sandero")).toEqual(["activity", "activity", "home_service"]);
    expect(categories("camel")).toEqual(["activity", "car_rental", "activity"]);
    expect(categories("transfer")).toEqual(["car_rental", "activity", "home_service"]);
    expect(categories("cleaning")[0]).toBe("transfer");
    expect(categories("nails")).toEqual(["beauty", "activity", "beauty"]);
    expect(categories("implants")).toEqual(["transfer", "home_service", "car_rental"]);
  });

  it("varies: two services of the same type don't get the same three", () => {
    for (const category of ["car_rental", "activity", "beauty"] as const) {
      const sets = published.filter((s) => s.category === category).map((s) => relatedServices(s, published).map((r) => r.id).sort().join());
      expect(new Set(sets).size, category).toBe(sets.length);
    }
  });

  it("fills up with other services when the complementary ones are missing", () => {
    const few = ["sandero", "transfer", "cleaning", "implants"].map(of);
    expect(relatedServices(of("sandero"), few).map((s) => s.id)).toEqual(["cleaning", "transfer"]); // not the implants
  });

  it("returns nothing when there is nothing to suggest, and accepts a service that is no longer published", () => {
    expect(relatedServices(of("camel"), [])).toEqual([]);
    expect(relatedServices(of("camel"), [of("camel"), of("veneers")])).toEqual([]);
    expect(relatedServices({ id: "gone", category: "activity" }, published)).toHaveLength(RELATED_LIMIT);
  });
});
