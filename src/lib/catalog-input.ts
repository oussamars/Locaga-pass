import type { I18nList, I18nText, PropertyGuide } from "@/db/schema";
import { SERVICE_CATEGORIES, type ServiceCategory } from "./categories";
import { isAllowedImageRef } from "./media";
import { madToMinor, MAX_MARGIN_BPS, percentToBps } from "./money";
import { normalizePhone } from "./request-input";

/**
 * Admin catalogue form parsing (pure, unit-tested). Turns raw form values into rows
 * the database accepts, or a map of field → error message (admin UI is English).
 */

export type FormReader = { get(name: string): string; getAll(name: string): string[] };

/** Adapts FormData (or a plain record in tests) to string accessors. */
export function formReader(data: FormData | Record<string, string | string[]>): FormReader {
  if (data instanceof FormData) {
    return {
      get: (n) => String(data.get(n) ?? ""),
      getAll: (n) => data.getAll(n).map(String),
    };
  }
  return {
    get: (n) => {
      const v = data[n];
      return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
    },
    getAll: (n) => {
      const v = data[n];
      return Array.isArray(v) ? v : v ? [v] : [];
    },
  };
}

export type FieldErrors = Record<string, string>;
export type Parsed<T> = { ok: true; data: T } | { ok: false; errors: FieldErrors };
export type MediaContext = { supabaseUrl: string; organizationId: string };

/** "a\n\n b \n" → ["a", "b"] */
export function lines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

class Collector {
  errors: FieldErrors = {};
  constructor(private readonly f: FormReader) {}

  text(name: string, { required = false, min = 0, max }: { required?: boolean; min?: number; max: number }): string {
    const v = this.f.get(name).trim();
    if (!v) {
      if (required) this.errors[name] = "Required.";
      return "";
    }
    if (v.length < min || v.length > max) this.errors[name] = min > 0 ? `Between ${min} and ${max} characters.` : `${max} characters maximum.`;
    return v;
  }

  i18n(base: string, opts: { required?: boolean; min?: number; max: number }): I18nText {
    return { fr: this.text(`${base}Fr`, opts), en: this.text(`${base}En`, { ...opts, required: false }) };
  }

  list(base: string, { maxItems = 20, maxLength = 200 } = {}): I18nList {
    const read = (name: string) => {
      const items = lines(this.f.get(name));
      if (items.length > maxItems) this.errors[name] = `${maxItems} lines maximum.`;
      else if (items.some((i) => i.length > maxLength)) this.errors[name] = `Each line: ${maxLength} characters maximum.`;
      return items;
    };
    return { fr: read(`${base}Fr`), en: read(`${base}En`) };
  }

  int(name: string, { min, max, required = false }: { min: number; max: number; required?: boolean }): number | null {
    const raw = this.f.get(name).trim();
    if (!raw) {
      if (required) this.errors[name] = "Required.";
      return null;
    }
    const n = Number(raw);
    if (!Number.isInteger(n) || n < min || n > max) {
      this.errors[name] = `Whole number between ${min} and ${max}.`;
      return null;
    }
    return n;
  }

  oneOf<T extends string>(name: string, values: readonly T[], fallback?: T): T {
    const v = this.f.get(name);
    if ((values as readonly string[]).includes(v)) return v as T;
    if (fallback !== undefined && !v) return fallback;
    this.errors[name] = "Invalid choice.";
    return values[0]!;
  }

  time(name: string): string {
    const v = this.f.get(name).trim();
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) this.errors[name] = "Use HH:MM (24h), e.g. 15:00.";
    return v;
  }

  phone(name: string, { required = false } = {}): string {
    const raw = this.f.get(name).trim();
    if (!raw) {
      if (required) this.errors[name] = "Required.";
      return "";
    }
    const p = normalizePhone(raw);
    if (!/^\+\d{8,15}$/.test(p)) this.errors[name] = "International format with country code, e.g. +212 6…";
    return p;
  }

  images(name: string, media: MediaContext, max: number): string[] {
    const refs = this.f.getAll(name).filter(Boolean);
    if (refs.length > max) this.errors[name] = `${max} photos maximum.`;
    if (refs.some((r) => !isAllowedImageRef(r, media.supabaseUrl, media.organizationId))) this.errors[name] = "Invalid photo. Upload it again.";
    return refs.slice(0, max);
  }

  checkbox(name: string): boolean {
    return ["on", "true", "1"].includes(this.f.get(name));
  }
}

export const PROPERTY_STATUSES = ["draft", "published", "archived"] as const;

export type PropertyFormData = {
  name: string;
  neighborhood: string;
  status: (typeof PROPERTY_STATUSES)[number];
  welcome: I18nText;
  wifiSsid: string | null;
  wifiPassword: string | null;
  checkinTime: string;
  checkoutTime: string;
  bedrooms: number | null;
  maxGuests: number | null;
  supportWhatsapp: string;
  coverImage: string | null;
  gallery: string[];
  guide: PropertyGuide;
};

/** Contacts textarea: one per line, "Label FR | Label EN | phone". */
export function parseContacts(text: string): { contacts: PropertyGuide["contacts"]; error: string | null } {
  const contacts: PropertyGuide["contacts"] = [];
  for (const line of lines(text)) {
    const parts = line.split("|").map((p) => p.trim());
    const [fr, en, phone] = parts.length === 2 ? [parts[0], parts[0], parts[1]] : parts;
    if (parts.length < 2 || parts.length > 3 || !fr || !phone || !/^\+?[\d\s-]{2,20}$/.test(phone)) {
      return { contacts: [], error: `Invalid line: "${line.slice(0, 40)}". Use: Label FR | Label EN | phone` };
    }
    contacts.push({ label: { fr, en: en || fr }, phone: phone.replace(/\s+/g, " ") });
  }
  if (contacts.length > 10) return { contacts: [], error: "10 contacts maximum." };
  return { contacts, error: null };
}

export function parsePropertyForm(f: FormReader, media: MediaContext): Parsed<PropertyFormData> {
  const c = new Collector(f);
  const name = c.text("name", { required: true, min: 2, max: 80 });
  const neighborhood = c.text("neighborhood", { required: true, min: 2, max: 80 });
  const status = c.oneOf("status", PROPERTY_STATUSES, "draft");
  const welcome = c.i18n("welcome", { required: true, min: 2, max: 120 });
  const wifiSsid = c.text("wifiSsid", { max: 64 }) || null;
  const wifiPassword = c.text("wifiPassword", { max: 64 }) || null;
  if (Boolean(wifiSsid) !== Boolean(wifiPassword)) c.errors[wifiSsid ? "wifiPassword" : "wifiSsid"] = "Fill in both the network name and the password (or neither).";
  const checkinTime = c.time("checkinTime");
  const checkoutTime = c.time("checkoutTime");
  const bedrooms = c.int("bedrooms", { min: 0, max: 20 });
  const maxGuests = c.int("maxGuests", { min: 1, max: 30 });
  const supportWhatsapp = c.phone("supportWhatsapp", { required: true });
  const [coverImage = null] = c.images("coverImage", media, 1);
  const gallery = c.images("gallery", media, 6);

  const houseRules = c.list("houseRules");
  const checkoutSteps = c.list("checkoutSteps");
  const appliances = c.list("appliances");
  const parking = c.i18n("parking", { max: 500 });
  const { contacts, error: contactsError } = parseContacts(f.get("contacts"));
  if (contactsError) c.errors.contacts = contactsError;

  if (Object.keys(c.errors).length) return { ok: false, errors: c.errors };
  return {
    ok: true,
    data: { name, neighborhood, status, welcome, wifiSsid, wifiPassword, checkinTime, checkoutTime, bedrooms, maxGuests, supportWhatsapp, coverImage, gallery, guide: { houseRules, checkoutSteps, parking, appliances, contacts } },
  };
}

export const PRICE_UNITS = ["per_person", "per_day", "per_trip", "flat", "on_request"] as const;
export const SERVICE_STATUSES = ["draft", "published"] as const;

export type ServiceFormData = {
  category: ServiceCategory;
  provider: string | null;
  title: I18nText;
  summary: I18nText;
  description: I18nText;
  inclusions: I18nList;
  image: string | null;
  priceUnit: (typeof PRICE_UNITS)[number];
  priceFromMinor: number | null;
  /** LOCAGA discount in basis points (0 = none). */
  discountBps: number;
  /** LOCAGA margin in basis points; null = not set. */
  marginBps: number | null;
  status: (typeof SERVICE_STATUSES)[number];
  featured: boolean;
  sortOrder: number;
  attributes: Record<string, string | number | boolean>;
};

export function parseServiceForm(f: FormReader, media: MediaContext): Parsed<ServiceFormData> {
  const c = new Collector(f);
  const category = c.oneOf("category", SERVICE_CATEGORIES);
  const provider = c.text("provider", { max: 60 }) || null;
  const title = c.i18n("title", { required: true, min: 2, max: 80 });
  const summary = c.i18n("summary", { required: true, min: 2, max: 140 });
  const description = c.i18n("description", { required: true, min: 2, max: 1500 });
  const inclusions = c.list("inclusions", { maxItems: 10, maxLength: 120 });
  const [image = null] = c.images("image", media, 1);
  const priceUnit = c.oneOf("priceUnit", PRICE_UNITS);
  const status = c.oneOf("status", SERVICE_STATUSES, "draft");
  const featured = c.checkbox("featured");
  const sortOrder = c.int("sortOrder", { min: 0, max: 999 }) ?? 0;

  let priceFromMinor: number | null = null;
  const priceRaw = f.get("price").trim();
  if (priceUnit !== "on_request") {
    if (!priceRaw) c.errors.price = "Required (or choose “On request”).";
    else {
      try {
        priceFromMinor = madToMinor(priceRaw);
      } catch {
        c.errors.price = "Amount in MAD, e.g. 380 or 1 250,50.";
      }
    }
  }

  // LOCAGA discount: a percentage of the catalogue price, shown to guests.
  let discountBps = 0;
  try {
    discountBps = percentToBps(f.get("discount"));
  } catch {
    c.errors.discount = "A percentage from 0 to 50, e.g. 10 or 12,5.";
  }
  if (discountBps > 0 && priceUnit === "on_request") c.errors.discount = "A discount needs a price (not “On request”).";

  // LOCAGA margin: the share of what the guest pays that LOCAGA keeps (internal, never shown
  // to guests). Empty = not set; 0 is a real value ("we keep nothing").
  let marginBps: number | null = null;
  if (f.get("margin").trim() !== "") {
    try {
      marginBps = percentToBps(f.get("margin"), MAX_MARGIN_BPS);
    } catch {
      c.errors.margin = "A percentage from 0 to 100, e.g. 20 or 12,5.";
    }
  }

  // Facts shown as chips to guests. Only meaningful ones are stored.
  const attributes: Record<string, string | number | boolean> = {};
  const duration = c.int("durationHours", { min: 1, max: 72 });
  if (duration !== null) attributes.durationHours = duration;
  if (category === "car_rental") {
    const seats = c.int("seats", { min: 1, max: 9 });
    if (seats !== null) attributes.seats = seats;
    const gearbox = f.get("gearbox");
    if (gearbox === "manual" || gearbox === "automatic") attributes.gearbox = gearbox;
    if (c.checkbox("airConditioning")) attributes.airConditioning = true;
  }
  // Medical consultation request: the guest form has no free-text message (no health details)
  // and the practitioner confirms suitability and price. Chosen per service by staff.
  if (c.checkbox("consultation")) attributes.consultation = true;

  if (Object.keys(c.errors).length) return { ok: false, errors: c.errors };
  return { ok: true, data: { category, provider, title, summary, description, inclusions, image, priceUnit, priceFromMinor, discountBps, marginBps, status, featured, sortOrder, attributes } };
}
