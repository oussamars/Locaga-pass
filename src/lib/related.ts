import { SERVICE_CATEGORIES, isHealthcare, type ServiceCategory } from "./categories";

/**
 * "You may also like": which services go well with the one on screen (pure, deterministic).
 * Not random: the suggestions don't change when a guest comes back to the page.
 */
export const RELATED_LIMIT = 3;

/** What to suggest next to each category, best first; one service is taken per entry. */
const COMPLEMENTS: Record<ServiceCategory, readonly ServiceCategory[]> = {
  // A car takes guests to the activities, then something for the apartment.
  car_rental: ["activity", "activity", "home_service"],
  // Another outing, and a car to get around between the two.
  activity: ["activity", "car_rental", "activity"],
  // Just landed: a car for the stay, a first outing, then something for the apartment.
  transfer: ["car_rental", "activity", "home_service"],
  // Cleaning and late check-out: a ride to the airport, then something to do meanwhile.
  home_service: ["transfer", "activity", "car_rental"],
  // Another treatment, and an outing.
  beauty: ["beauty", "activity", "beauty"],
  // Medical pages: practical help only. Never another procedure, and no quad ride either.
  health: ["transfer", "home_service", "car_rental"],
  dental: ["transfer", "home_service", "car_rental"],
  medical_aesthetics: ["transfer", "home_service", "car_rental"],
};

/** Used when a complementary category is missing or too small. */
const FALLBACK: readonly ServiceCategory[] = ["car_rental", "transfer", "home_service", "activity", "beauty"];

type Item = { id: string; category: ServiceCategory };

/**
 * Up to `limit` services from `published` (the caller passes published services only).
 *
 * - Never the current service, never twice the same one.
 * - Never a medical service: we don't push health procedures, not even from another one.
 * - The current service's position in the catalogue shifts where we start in each category,
 *   so neighbouring pages don't all show the same three.
 */
export function relatedServices<T extends Item>(current: Item, published: readonly T[], limit = RELATED_LIMIT): T[] {
  const shift = Math.max(0, published.findIndex((s) => s.id === current.id)); // not listed → 0
  const queues = new Map<ServiceCategory, T[]>(
    SERVICE_CATEGORIES.filter((c) => !isHealthcare(c)).map((category) => {
      const list = published.filter((s) => s.category === category && s.id !== current.id);
      const start = list.length > 0 ? shift % list.length : 0;
      return [category, [...list.slice(start), ...list.slice(0, start)]];
    }),
  );
  const picked: T[] = [];
  const take = (category: ServiceCategory) => {
    const next = picked.length < limit ? queues.get(category)?.shift() : undefined;
    if (next) picked.push(next);
    return next !== undefined;
  };
  COMPLEMENTS[current.category].forEach(take);
  for (const category of FALLBACK) while (take(category));
  return picked;
}
