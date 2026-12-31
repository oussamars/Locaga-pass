/**
 * Service categories: the single list used by the database enum, the admin, the guest
 * catalogue and the request rules. Order = display order (car rental first: LOCAGA's main
 * service; then the medical categories, grouped under "Healthcare" for guests; beauty last).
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
 * "Santé" / "Healthcare": one guest-facing entry for the three medical categories, so the
 * catalogue's first row of chips stays short. Exists only in code (not stored).
 * Beauty is separate: an ordinary category with its own card and chip.
 */
export const HEALTHCARE = "healthcare" as const;
export const HEALTHCARE_CATEGORIES = ["health", "dental", "medical_aesthetics"] as const satisfies readonly ServiceCategory[];

/** Photos of the two home cards. */
export const HEALTHCARE_COVER = "/demo/health-beauty-cover.jpg";
export const BEAUTY_COVER = "/demo/beauty-cover.jpg";

export function isHealthcare(category: ServiceCategory): boolean {
  return (HEALTHCARE_CATEGORIES as readonly string[]).includes(category);
}

/** A guest catalogue filter (`?category=`): one category, or the Healthcare group. */
export type CategoryFilter = ServiceCategory | typeof HEALTHCARE;

/** Reads `?category=`; anything unknown → null (the whole catalogue). */
export function parseCategoryFilter(value: string | string[] | undefined): CategoryFilter | null {
  if (typeof value !== "string") return null;
  return value === HEALTHCARE || (SERVICE_CATEGORIES as readonly string[]).includes(value) ? (value as CategoryFilter) : null;
}

export function matchesFilter(category: ServiceCategory, filter: CategoryFilter | null): boolean {
  if (filter === null) return true;
  return filter === HEALTHCARE ? isHealthcare(category) : category === filter;
}

/**
 * Order of the whole catalogue ("Tout"): cars first, then the other services mixed, so no
 * type is left at the end. Each group (activities, healthcare, beauty, transfers + home
 * services) is spread evenly over the list. The mix is fixed, not random: the list doesn't
 * move when a guest comes back from a service page.
 */
export function mixedOrder<T extends { category: ServiceCategory }>(services: readonly T[]): T[] {
  const cars = services.filter((s) => s.category === "car_rental");
  const groups = [
    services.filter((s) => s.category === "activity"),
    services.filter((s) => isHealthcare(s.category)),
    services.filter((s) => s.category === "beauty"),
    services.filter((s) => s.category === "transfer" || s.category === "home_service"),
  ];
  const mixed = groups
    .flatMap((group) => group.map((service, i) => ({ service, position: (i + 0.5) / group.length })))
    .toSorted((a, b) => a.position - b.position);
  return [...cars, ...mixed.map((m) => m.service)];
}

/**
 * Categories whose new services start as a medical consultation request (no free-text
 * message; the practitioner confirms suitability and price). Staff can switch it per service.
 */
export const CONSULTATION_BY_DEFAULT: readonly ServiceCategory[] = HEALTHCARE_CATEGORIES;

/** Admin labels (admin UI is English). Plural = section headings, singular = table cells. */
export const CATEGORY_LABEL: Record<ServiceCategory, string> = {
  car_rental: "Car rental",
  activity: "Activity",
  transfer: "Transfer",
  home_service: "Home service",
  health: "General medicine",
  dental: "Dental aesthetics",
  medical_aesthetics: "Medical aesthetics",
  beauty: "Beauty & personal care",
};

export const CATEGORY_HEADING: Record<ServiceCategory, string> = {
  car_rental: "Car rental",
  activity: "Activities & excursions",
  transfer: "Transfers",
  home_service: "Home services",
  health: "General medicine",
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
