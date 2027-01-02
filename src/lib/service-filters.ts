import { HEALTHCARE_CATEGORIES, SERVICE_CATEGORIES, type ServiceCategory } from "./categories";

/**
 * Filters of the admin service list. They live in the URL (?q=&category=&status=), so a
 * refresh, the Back button and the 30 s live refresh keep them. Pure: no React, no database.
 */
export const VISIBILITY_FILTERS = ["published", "hidden"] as const;
export type VisibilityFilter = (typeof VISIBILITY_FILTERS)[number];

export type ServiceFilters = {
  q: string;
  /** null = every category. */
  category: ServiceCategory | null;
  /** null = published and hidden. "hidden" = not visible to guests (status "draft"). */
  status: VisibilityFilter | null;
};

export const NO_FILTERS: ServiceFilters = { q: "", category: null, status: null };
export const MAX_QUERY_LENGTH = 80;

/**
 * Admin order: activities first, then cars, transfers, home, healthcare, beauty. Categories
 * not named here (any future one) follow, so none can vanish from the list.
 */
export const ADMIN_CATEGORY_ORDER: readonly ServiceCategory[] = [
  ...new Set<ServiceCategory>(["activity", "car_rental", "transfer", "home_service", ...HEALTHCARE_CATEGORIES, "beauty", ...SERVICE_CATEGORIES]),
];

type RawParam = string | string[] | undefined;

function oneOf<T extends string>(value: RawParam, allowed: readonly T[]): T | null {
  return allowed.find((v) => v === value) ?? null;
}

/** Reads the URL parameters. Unknown or repeated values are ignored (= no filter). */
export function parseServiceFilters(params: { q?: RawParam; category?: RawParam; status?: RawParam }): ServiceFilters {
  const q = typeof params.q === "string" ? params.q : "";
  return {
    q: q.replace(/\s+/g, " ").trim().slice(0, MAX_QUERY_LENGTH).trimEnd(),
    category: oneOf(params.category, SERVICE_CATEGORIES),
    status: oneOf(params.status, VISIBILITY_FILTERS),
  };
}

/** Canonical URL of the list for these filters; the default view has no parameters. */
export function serviceListHref(filters: ServiceFilters): string {
  const { q, category, status } = parseServiceFilters({ q: filters.q, category: filters.category ?? undefined, status: filters.status ?? undefined });
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (category) params.set("category", category);
  if (status) params.set("status", status);
  const query = params.toString();
  return query ? `/admin/services?${query}` : "/admin/services";
}

/** Lower case without accents or ligatures: "Épilation" → "epilation", "cœur" → "coeur". */
export function normalizeForSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/’/g, "'");
}

type Filterable = { category: ServiceCategory; status: "draft" | "published"; title: { fr: string; en: string }; provider: string | null };

/** Every typed word must appear in the French name, the English name or the provider. */
function matchesQuery(service: Filterable, q: string): boolean {
  const haystack = normalizeForSearch([service.title.fr, service.title.en, service.provider ?? ""].join(" "));
  return normalizeForSearch(q)
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}

/** Applies the filters and the admin category order (the order inside a category is kept). */
export function filterServices<T extends Filterable>(services: readonly T[], { q, category, status }: ServiceFilters): T[] {
  return services
    .filter((s) => category === null || s.category === category)
    .filter((s) => status === null || (s.status === "published") === (status === "published"))
    .filter((s) => matchesQuery(s, q))
    .toSorted((a, b) => ADMIN_CATEGORY_ORDER.indexOf(a.category) - ADMIN_CATEGORY_ORDER.indexOf(b.category));
}
