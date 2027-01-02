import type { I18nText } from "@/db/schema";
import { isAllowedImageRef } from "./media";
import type { FieldErrors, FormReader, Parsed } from "./catalog-input";

/**
 * Local guide categories: the single list used by the database enum, the admin and the guest
 * page. Order = display order. New values are only APPENDED (see src/db/schema.ts).
 */
export const LOCAL_PLACE_CATEGORIES = ["restaurant", "beach", "pharmacy", "supermarket"] as const;
export type LocalPlaceCategory = (typeof LOCAL_PLACE_CATEGORIES)[number];

/** Photo of the guide page's "favourite places" card. */
export const LOCAL_GUIDE_COVER = "/demo/local-guide-cover.jpg";

/** Admin labels (English). Guest labels are in messages/*.json, "localGuide" namespace. */
export const LOCAL_PLACE_CATEGORY_LABEL: Record<LocalPlaceCategory, string> = {
  restaurant: "Restaurants",
  beach: "Beaches",
  pharmacy: "Pharmacies",
  supermarket: "Supermarkets",
};

export const LOCAL_PLACE_STATUSES = ["draft", "published"] as const;

/** Map hosts staff may link to, each with the paths that really are maps (google.com also serves redirects). */
const isMapsPath = (path: string) => path === "/maps" || path.startsWith("/maps/");
const anyPath = () => true;
const MAP_HOSTS = new Map<string, (path: string) => boolean>([
  ["www.google.com", isMapsPath],
  ["google.com", isMapsPath],
  ["maps.google.com", (path) => path === "/" || isMapsPath(path)],
  ["maps.app.goo.gl", anyPath],
  ["goo.gl", isMapsPath],
  ["maps.apple.com", anyPath],
  ["www.openstreetmap.org", anyPath],
]);

/**
 * Returns the normalized link, or null when it isn't an https link to an allowed map service.
 * The URL is parsed and its host compared exactly, so "google.com.evil.com" or
 * "https://google.com@evil.com" can't pass. The parser's own output is what gets stored.
 */
export function parseMapUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  return MAP_HOSTS.get(url.hostname)?.(url.pathname) ? url.href : null;
}

/** Official Google Maps search link: https://developers.google.com/maps/documentation/urls */
export function mapSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query })}`;
}

export type LocalPlaceFormData = {
  category: LocalPlaceCategory;
  name: string;
  description: I18nText;
  area: string | null;
  mapUrl: string;
  /** Optional photo: /demo/… or a file in the organization's own bucket folder. */
  image: string | null;
  status: (typeof LOCAL_PLACE_STATUSES)[number];
  sortOrder: number;
};

const MAX_MAP_URL = 2000;

/** Admin form → validated row, or field → error message (same contract as catalog-input.ts). */
export function parseLocalPlaceForm(f: FormReader, media: { supabaseUrl: string; organizationId: string }): Parsed<LocalPlaceFormData> {
  const errors: FieldErrors = {};
  const text = (name: string, { min = 0, max, required = false }: { min?: number; max: number; required?: boolean }) => {
    const v = f.get(name).trim();
    if (!v) {
      if (required) errors[name] = "Required.";
    } else if (v.length < min || v.length > max) {
      errors[name] = min > 0 ? `Between ${min} and ${max} characters.` : `${max} characters maximum.`;
    }
    return v;
  };

  const category = LOCAL_PLACE_CATEGORIES.find((c) => c === f.get("category"));
  if (!category) errors.category = "Invalid choice.";
  const status = LOCAL_PLACE_STATUSES.find((s) => s === (f.get("status") || "draft"));
  if (!status) errors.status = "Invalid choice.";

  const name = text("name", { required: true, min: 2, max: 80 });
  const description = { fr: text("descriptionFr", { required: true, min: 2, max: 300 }), en: text("descriptionEn", { max: 300 }) };
  const area = text("area", { max: 80 }) || null;

  const rawMapUrl = text("mapUrl", { required: true, max: MAX_MAP_URL });
  const mapUrl = parseMapUrl(rawMapUrl);
  if (!mapUrl && !errors.mapUrl) errors.mapUrl = "Use an https link from Google Maps, Apple Maps or OpenStreetMap.";

  const image = f.get("image") || null;
  if (image && !isAllowedImageRef(image, media.supabaseUrl, media.organizationId)) errors.image = "Invalid photo. Upload it again.";

  const rawOrder = f.get("sortOrder").trim();
  const sortOrder = /^\d{1,3}$/.test(rawOrder || "0") ? Number(rawOrder) : null;
  if (sortOrder === null) errors.sortOrder = "Whole number between 0 and 999.";

  if (!category || !status || !mapUrl || sortOrder === null || Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, data: { category, name, description, area, mapUrl, image, status, sortOrder } };
}
