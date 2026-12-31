import { describe, expect, it } from "vitest";
import { formReader, lines, parseContacts, parsePropertyForm, parseServiceForm } from "@/lib/catalog-input";
import { orgMediaPrefix } from "@/lib/media";

const media = { supabaseUrl: "https://abc.supabase.co", organizationId: "11111111-1111-4111-8111-111111111111" };
const upload = orgMediaPrefix(media.supabaseUrl, media.organizationId) + "3f2c1a4e-0b7d-4c8e-9a1b-2c3d4e5f6a7b.webp";

const property = {
  name: "Appartement Océan",
  neighborhood: "Marina",
  status: "published",
  welcomeFr: "Bienvenue",
  welcomeEn: "Welcome",
  wifiSsid: "LOCAGA-5G",
  wifiPassword: "secret-123",
  checkinTime: "15:00",
  checkoutTime: "11:00",
  bedrooms: "2",
  maxGuests: "4",
  supportWhatsapp: "+212 665 66 33 51",
  houseRulesFr: "Pas de fête\n\n  Non-fumeur  ",
  houseRulesEn: "No parties",
  contacts: "Police | Police | 19\nAssistance LOCAGA | LOCAGA support | +212 665663351",
  coverImage: upload,
  gallery: ["/demo/car-suv.jpg", upload],
};

describe("lines", () => {
  it("splits, trims and drops blank lines", () => {
    expect(lines(" a \r\n\n b\n")).toEqual(["a", "b"]);
  });
});

describe("parseContacts", () => {
  it("reads 'FR | EN | phone' and 'Label | phone'", () => {
    expect(parseContacts("Police | Police | 19\nPompiers | 15")).toEqual({
      contacts: [
        { label: { fr: "Police", en: "Police" }, phone: "19" },
        { label: { fr: "Pompiers", en: "Pompiers" }, phone: "15" },
      ],
      error: null,
    });
  });
  it("rejects malformed lines", () => {
    expect(parseContacts("Just a label").error).toMatch(/Invalid line/);
    expect(parseContacts("A | B | not-a-phone").error).toMatch(/Invalid line/);
  });
});

describe("parsePropertyForm", () => {
  it("accepts a complete property and normalizes values", () => {
    const r = parsePropertyForm(formReader(property), media);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data).toMatchObject({
      status: "published",
      supportWhatsapp: "+212665663351",
      bedrooms: 2,
      coverImage: upload,
      gallery: ["/demo/car-suv.jpg", upload],
      guide: { houseRules: { fr: ["Pas de fête", "Non-fumeur"], en: ["No parties"] } },
    });
    expect(r.data.guide.contacts).toHaveLength(2);
  });

  it.each([
    [{ name: "" }, "name", "Required."],
    [{ welcomeFr: "" }, "welcomeFr", "Required."],
    [{ checkinTime: "3pm" }, "checkinTime", /HH:MM/],
    [{ checkoutTime: "25:00" }, "checkoutTime", /HH:MM/],
    [{ wifiPassword: "" }, "wifiPassword", /both/],
    [{ supportWhatsapp: "0665" }, "supportWhatsapp", /International/],
    [{ bedrooms: "2.5" }, "bedrooms", /Whole number/],
    [{ status: "hacked" }, "status", "Invalid choice."],
    [{ coverImage: "https://evil.example.com/x.jpg" }, "coverImage", /Invalid photo/],
    [{ gallery: Array(7).fill("/demo/car-suv.jpg") }, "gallery", /6 photos/],
    [{ houseRulesFr: Array(21).fill("rule").join("\n") }, "houseRulesFr", /20 lines/],
  ])("%j → error on %s", (override, field, message) => {
    const r = parsePropertyForm(formReader({ ...property, ...override } as Record<string, string | string[]>), media);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[field]).toMatch(message);
  });
});

describe("parseServiceForm", () => {
  const service = {
    category: "car_rental",
    provider: "LOCAGA Cars",
    titleFr: "Dacia Sandero",
    titleEn: "Dacia Sandero",
    summaryFr: "5 places",
    summaryEn: "5 seats",
    descriptionFr: "Citadine",
    descriptionEn: "City car",
    inclusionsFr: "Assurance\nLivraison",
    priceUnit: "per_day",
    price: "300",
    status: "published",
    featured: "on",
    sortOrder: "10",
    seats: "5",
    gearbox: "manual",
    airConditioning: "on",
    image: "/demo/car-sandero.jpg",
  };

  it("parses a car with its facts and converts the price to centimes", () => {
    const r = parseServiceForm(formReader(service), media);
    expect(r.ok && r.data).toMatchObject({
      priceFromMinor: 30_000,
      featured: true,
      sortOrder: 10,
      attributes: { seats: 5, gearbox: "manual", airConditioning: true },
      inclusions: { fr: ["Assurance", "Livraison"], en: [] },
    });
  });

  it("drops car-only facts for other categories", () => {
    const r = parseServiceForm(formReader({ ...service, category: "activity", priceUnit: "per_person", durationHours: "2" }), media);
    expect(r.ok && r.data.attributes).toEqual({ durationHours: 2 });
  });

  it("accepts the Health & Beauty categories and stores the consultation flag only when ticked", () => {
    const base = { ...service, priceUnit: "flat", price: "2000" };
    const dental = parseServiceForm(formReader({ ...base, category: "dental", consultation: "on" }), media);
    expect(dental.ok && dental.data).toMatchObject({ category: "dental", attributes: { consultation: true } });
    const beauty = parseServiceForm(formReader({ ...base, category: "beauty" }), media);
    expect(beauty.ok && beauty.data.attributes).toEqual({});
    expect(parseServiceForm(formReader({ ...base, category: "surgery" }), media).ok).toBe(false);
  });

  it("parses the LOCAGA discount percentage into basis points (empty = none)", () => {
    const ten = parseServiceForm(formReader({ ...service, discount: "10" }), media);
    expect(ten.ok && ten.data.discountBps).toBe(1_000);
    const decimal = parseServiceForm(formReader({ ...service, discount: "12,5" }), media);
    expect(decimal.ok && decimal.data.discountBps).toBe(1_250);
    const none = parseServiceForm(formReader(service), media);
    expect(none.ok && none.data.discountBps).toBe(0);
  });

  it("refuses discounts above 50 %, malformed ones, and discounts on 'on request' services", () => {
    for (const bad of ["60", "-10", "dix"]) {
      expect(parseServiceForm(formReader({ ...service, discount: bad }), media), bad).toMatchObject({ ok: false, errors: { discount: /0 to 50/ } });
    }
    expect(parseServiceForm(formReader({ ...service, price: "", priceUnit: "on_request", discount: "10" }), media)).toMatchObject({ ok: false, errors: { discount: /needs a price/ } });
  });

  it("parses the LOCAGA margin (internal): empty = not set, 0 to 100 %, also for 'on request' services", () => {
    const none = parseServiceForm(formReader({ ...service }), media);
    expect(none.ok && none.data.marginBps).toBeNull();
    const twenty = parseServiceForm(formReader({ ...service, margin: "20" }), media);
    expect(twenty.ok && twenty.data.marginBps).toBe(2_000);
    const own = parseServiceForm(formReader({ ...service, margin: "100" }), media);
    expect(own.ok && own.data.marginBps).toBe(10_000);
    const zero = parseServiceForm(formReader({ ...service, margin: "0" }), media);
    expect(zero.ok && zero.data.marginBps).toBe(0);
    const onRequest = parseServiceForm(formReader({ ...service, price: "", priceUnit: "on_request", margin: "15" }), media);
    expect(onRequest.ok && onRequest.data.marginBps).toBe(1_500);
    for (const bad of ["101", "-5", "abc"]) {
      expect(parseServiceForm(formReader({ ...service, margin: bad }), media), bad).toMatchObject({ ok: false, errors: { margin: /0 to 100/ } });
    }
  });

  it("requires a price unless the price is on request", () => {
    expect(parseServiceForm(formReader({ ...service, price: "" }), media)).toMatchObject({ ok: false, errors: { price: /Required/ } });
    const onRequest = parseServiceForm(formReader({ ...service, price: "", priceUnit: "on_request" }), media);
    expect(onRequest.ok && onRequest.data.priceFromMinor).toBeNull();
  });

  it.each([
    [{ price: "-5" }, "price"],
    [{ price: "12.345" }, "price"],
    [{ category: "partner_offer" }, "category"],
    [{ priceUnit: "free" }, "priceUnit"],
    [{ titleFr: "x" }, "titleFr"],
    [{ seats: "40" }, "seats"],
    [{ image: "javascript:alert(1)" }, "image"],
  ])("%j → error on %s", (override, field) => {
    const r = parseServiceForm(formReader({ ...service, ...override }), media);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[field]).toBeTruthy();
  });
});
