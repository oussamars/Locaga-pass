import { describe, expect, it } from "vitest";
import { SERVICE_CATEGORIES, type ServiceCategory } from "@/lib/categories";
import { ADMIN_CATEGORY_ORDER, filterServices, MAX_QUERY_LENGTH, NO_FILTERS, parseServiceFilters, serviceListHref } from "@/lib/service-filters";

const service = (fr: string, en: string, category: ServiceCategory, provider: string | null = null, status: "draft" | "published" = "published") => ({ title: { fr, en }, category, provider, status });
const all = [
  service("Épilation au fil", "Threading", "beauty", "Salon Cœur d’Agadir"),
  service("Ménage", "Cleaning", "home_service"),
  service("Dacia Duster", "Dacia Duster", "car_rental", "LOCAGA", "draft"),
  service("Balade à dos de chameau", "Camel ride", "activity", "AgadirVisit"),
  service("Balade en quad", "Quad ride", "activity", "Dunes Évasion", "draft"),
];
const names = (filters: Partial<typeof NO_FILTERS>) => filterServices(all, { ...NO_FILTERS, ...filters }).map((s) => s.title.en);

describe("parseServiceFilters", () => {
  it("reads known values and tidies the search text", () => {
    expect(parseServiceFilters({ q: "  ménage   été ", category: "home_service", status: "hidden" })).toEqual({ q: "ménage été", category: "home_service", status: "hidden" });
  });
  it("ignores unknown, repeated and missing values", () => {
    expect(parseServiceFilters({ q: ["a", "b"], category: "toString", status: "draft" })).toEqual(NO_FILTERS);
    expect(parseServiceFilters({ category: ["home_service"], status: "" })).toEqual(NO_FILTERS);
    expect(parseServiceFilters({})).toEqual(NO_FILTERS);
  });
  it("caps the search text", () => {
    expect(parseServiceFilters({ q: "x".repeat(500) }).q).toHaveLength(MAX_QUERY_LENGTH);
  });
});

describe("serviceListHref", () => {
  it("has no parameters by default and round-trips through the parser", () => {
    expect(serviceListHref(NO_FILTERS)).toBe("/admin/services");
    const filters = { q: "bébé & co", category: "home_service", status: "published" } as const;
    const params = new URL(serviceListHref(filters), "http://x").searchParams;
    expect(parseServiceFilters(Object.fromEntries(params))).toEqual(filters);
  });
  it("is the same while only a trailing space is typed", () => {
    expect(serviceListHref({ ...NO_FILTERS, q: "lit " })).toBe(serviceListHref({ ...NO_FILTERS, q: "lit" }));
  });
});

describe("filterServices", () => {
  it("ignores case and accents, both ways", () => {
    expect(names({ q: "epilation" })).toEqual(["Threading"]);
    expect(names({ q: "ÉPILATION" })).toEqual(["Threading"]);
    expect(names({ q: "dùster" })).toEqual(["Dacia Duster"]);
    expect(names({ q: "coeur d'agadir" })).toEqual(["Threading"]);
  });
  it("searches the French name, the English name and the provider, all words required", () => {
    expect(names({ q: "menage" })).toEqual(["Cleaning"]);
    expect(names({ q: "clean" })).toEqual(["Cleaning"]);
    expect(names({ q: "evasion" })).toEqual(["Quad ride"]);
    expect(names({ q: "ride agadirvisit" })).toEqual(["Camel ride"]);
    expect(names({ q: "ride zzz" })).toEqual([]);
  });
  it("combines search, category and status", () => {
    expect(names({ q: "balade", category: "activity", status: "published" })).toEqual(["Camel ride"]);
    expect(names({ q: "balade", category: "activity", status: "hidden" })).toEqual(["Quad ride"]);
    expect(names({ q: "balade", category: "beauty" })).toEqual([]);
    expect(names({ status: "hidden" })).toEqual(["Quad ride", "Dacia Duster"]);
  });
  it("orders by category and keeps the order inside a category", () => {
    expect(names({})).toEqual(["Camel ride", "Quad ride", "Dacia Duster", "Cleaning", "Threading"]);
  });
  it("lists every category exactly once, so none can vanish", () => {
    expect(ADMIN_CATEGORY_ORDER.toSorted()).toEqual([...SERVICE_CATEGORIES].sort());
  });
});
