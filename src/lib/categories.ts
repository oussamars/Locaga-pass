/**
 * Service categories: the single list used by the database enum, the admin, the guest
 * catalogue and the request rules. Order = display order (car rental first: LOCAGA's main
 * service; the Health & Beauty categories last, grouped under one entry for guests).
 */
export const SERVICE_CATEGORIES = [
  "car_rental",
  "activity",
  "transfer",
  "home_service",
  "health",
  "dental",
  "medical_aesthetics",
  "beauty",
] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

/**
 * "Santé & Beauté" / "Health & Beauty": one guest-facing entry for four categories, so the
 * home page and the first row of catalogue chips stay short. Exists only in code (not stored).
 */
export const HEALTH_BEAUTY = "health_beauty" as const;
export const HEALTH_BEAUTY_CATEGORIES = ["health", "dental", "medical_aesthetics", "beauty"] as const satisfies readonly ServiceCategory[];

/** Photo of the home card: a general wellness picture, not one treatment. */
export const HEALTH_BEAUTY_COVER = "/demo/health-beauty-cover.jpg";

export function isHealthBeauty(category: ServiceCategory): boolean {
  return (HEALTH_BEAUTY_CATEGORIES as readonly string[]).includes(category);
}

/** A guest catalogue filter (`?category=`): one category, or the Health & Beauty group. */
export type CategoryFilter = ServiceCategory | typeof HEALTH_BEAUTY;

/** Reads `?category=`; anything unknown → null (the whole catalogue). */
export function parseCategoryFilter(value: string | string[] | undefined): CategoryFilter | null {
  if (typeof value !== "string") return null;
  return value === HEALTH_BEAUTY || (SERVICE_CATEGORIES as readonly string[]).includes(value) ? (value as CategoryFilter) : null;
}

export function matchesFilter(category: ServiceCategory, filter: CategoryFilter | null): boolean {
  if (filter === null) return true;
  return filter === HEALTH_BEAUTY ? isHealthBeauty(category) : category === filter;
}

/**
 * Categories whose new services start as a medical consultation request (no free-text
 * message; the practitioner confirms suitability and price). Staff can switch it per service.
 */
export const CONSULTATION_BY_DEFAULT: readonly ServiceCategory[] = ["health", "dental", "medical_aesthetics"];

/** Admin labels (admin UI is English). Plural = section headings, singular = table cells. */
export const CATEGORY_LABEL: Record<ServiceCategory, string> = {
  car_rental: "Car rental",
  activity: "Activity",
  transfer: "Transfer",
  home_service: "Home service",
  health: "Healthcare",
  dental: "Dental aesthetics",
  medical_aesthetics: "Medical aesthetics",
  beauty: "Beauty & personal care",
};

export const CATEGORY_HEADING: Record<ServiceCategory, string> = {
  car_rental: "Car rental",
  activity: "Activities & excursions",
  transfer: "Transfers",
  home_service: "Home services",
  health: "Healthcare",
  dental: "Dental aesthetics",
  medical_aesthetics: "Medical aesthetics",
  beauty: "Beauty & personal care",
};

/** Label for a category coming from the database as a plain string (unknown → as is). */
export function categoryLabel(category: string, plural = false): string {
  const map = plural ? CATEGORY_HEADING : CATEGORY_LABEL;
  return (map as Record<string, string>)[category] ?? category;
}

/** True when the service's requests use the medical consultation form. */
export function isConsultation(attributes: Record<string, unknown> | null | undefined): boolean {
  return attributes?.consultation === true;
}
