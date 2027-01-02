import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LOCAL_PLACES } from "../../scripts/seed-local-places";
import { formReader } from "../../src/lib/catalog-input";
import { LOCAL_GUIDE_COVER, LOCAL_PLACE_CATEGORIES, mapSearchUrl, parseLocalPlaceForm, parseMapUrl } from "../../src/lib/local-places";

describe("parseMapUrl", () => {
  it.each([
    "https://www.google.com/maps/search/?api=1&query=Agadir",
    "https://www.google.com/maps?q=Agadir",
    "https://google.com/maps/place/Agadir",
    "https://maps.google.com/?q=Agadir",
    "https://maps.app.goo.gl/AbC123",
    "https://goo.gl/maps/AbC123",
    "https://maps.apple.com/?q=Agadir",
    "https://www.openstreetmap.org/#map=15/30.42/-9.60",
  ])("accepts %s", (url) => {
    expect(parseMapUrl(url)).toBe(url);
  });

  it.each([
    "",
    "Agadir beach",
    "http://www.google.com/maps/place/Agadir",
    "javascript:alert(1)//www.google.com/maps",
    "data:text/html,https://www.google.com/maps",
    "//www.google.com/maps",
    "https://google.com.evil.com/maps",
    "https://evil.com/www.google.com/maps",
    "https://evil.com/?u=https://www.google.com/maps",
    "https://www.google.com@evil.com/maps",
    "https://user:pass@www.google.com/maps",
    "https://www.google.com:8443/maps",
    "https://www.google.com./maps",
    "https://evil-google.com/maps",
    "https://evil.maps.google.com/",
    "https://www.gооgle.com/maps", // Cyrillic "о"
    "https://www.google.com/url?q=https://evil.com",
    "https://www.google.com/maps/../url?q=https://evil.com",
    "https://www.google.com/maps/%2e%2e/url?q=https://evil.com",
    "https://www.google.com/mapsevil",
    "https://maps.google.com/url?q=https://evil.com",
    "https://goo.gl/AbC123",
  ])("rejects %s", (url) => {
    expect(parseMapUrl(url)).toBeNull();
  });

  it("returns the normalized link", () => {
    expect(parseMapUrl("  HTTPS://WWW.GOOGLE.COM/maps/place/A  ")).toBe("https://www.google.com/maps/place/A");
  });
});

describe("parseLocalPlaceForm", () => {
  const media = { supabaseUrl: "https://db.example", organizationId: "org-1" };
  const valid = { category: "beach", name: " Plage ", descriptionFr: "Sable fin.", descriptionEn: "", area: "", mapUrl: mapSearchUrl("Plage d'Agadir"), status: "published", sortOrder: "3" };
  const errorsOf = (over: Record<string, string>) => {
    const r = parseLocalPlaceForm(formReader({ ...valid, ...over }), media);
    return r.ok ? {} : r.errors;
  };

  it("trims the values; English and area are optional", () => {
    expect(parseLocalPlaceForm(formReader(valid), media)).toEqual({
      ok: true,
      data: { category: "beach", name: "Plage", description: { fr: "Sable fin.", en: "" }, area: null, mapUrl: valid.mapUrl, image: null, status: "published", sortOrder: 3 },
    });
  });

  it("accepts a demo photo or the organization's own upload, nothing else", () => {
    const own = "https://db.example/storage/v1/object/public/media/org-1/00000000-0000-4000-8000-000000000001.webp";
    for (const image of ["/demo/agadir-beach.jpg", own]) {
      const r = parseLocalPlaceForm(formReader({ ...valid, image }), media);
      expect(r.ok && r.data.image).toBe(image);
    }
    for (const image of ["https://evil.com/a.jpg", "/demo/../secret.jpg", own.replace("org-1", "org-2")]) expect(errorsOf({ image })).toHaveProperty("image");
  });

  it("defaults to a hidden draft with order 0", () => {
    const r = parseLocalPlaceForm(formReader({ ...valid, status: "", sortOrder: "" }), media);
    expect(r.ok && [r.data.status, r.data.sortOrder]).toEqual(["draft", 0]);
  });

  it("reports every missing required field at once", () => {
    expect(Object.keys(errorsOf({ name: "", descriptionFr: " ", mapUrl: "" })).sort()).toEqual(["descriptionFr", "mapUrl", "name"]);
  });

  it.each([
    ["category", "nightclub"],
    ["status", "archived"],
    ["sortOrder", "-1"],
    ["sortOrder", "1.5"],
    ["sortOrder", "1000"],
    ["name", "x".repeat(81)],
    ["descriptionFr", "x".repeat(301)],
    ["descriptionEn", "x".repeat(301)],
    ["area", "x".repeat(81)],
    ["mapUrl", "https://google.com.evil.com/maps"],
    ["mapUrl", `https://www.google.com/maps/${"x".repeat(2000)}`],
  ])("rejects %s = %.40s", (field, value) => {
    expect(Object.keys(errorsOf({ [field]: value }))).toEqual([field]);
  });
});

describe("demo places", () => {
  it("cover every category, use valid map links and are translated", () => {
    expect(new Set(LOCAL_PLACES.filter((p) => p.status === "published").map((p) => p.category))).toEqual(new Set(LOCAL_PLACE_CATEGORIES));
    for (const p of LOCAL_PLACES) {
      expect(parseMapUrl(p.mapUrl), p.name).toBe(p.mapUrl);
      expect(p.description.fr && p.description.en, p.name).toBeTruthy();
    }
  });

  it("every published place has a photo that exists in public/demo; so does the guide card", () => {
    for (const p of LOCAL_PLACES.filter((x) => x.status === "published")) expect(p.image && existsSync(`public${p.image}`), p.name).toBe(true);
    expect(existsSync(`public${LOCAL_GUIDE_COVER}`)).toBe(true);
  });

  it("restaurants and pharmacies are clearly marked as demo; one draft proves drafts stay hidden", () => {
    for (const p of LOCAL_PLACES.filter((x) => x.category === "restaurant" || x.category === "pharmacy")) expect(p.name).toMatch(/\(démo\)$/);
    expect(LOCAL_PLACES.some((p) => p.status === "draft")).toBe(true);
  });
});
