/**
 * Guest-portal locale rules (pure, unit-tested).
 * The locale is NOT part of the URL, so the QR code URL stays the same forever.
 * Priority: explicit choice (cookie) → phone language (Accept-Language) → French.
 */
export const LOCALES = ["fr", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "fr";
export const LOCALE_COOKIE = "NEXT_LOCALE";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** Parses "en-GB,en;q=0.9,fr;q=0.8" and returns the best supported locale, if any. */
export function matchAcceptLanguage(header: string | null | undefined): Locale | null {
  if (!header) return null;
  const ranked = header
    .split(",")
    .map((part, index) => {
      const [tag = "", ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const weight = q ? Number(q.slice(2)) : 1;
      return { lang: tag.toLowerCase().split("-")[0] ?? "", weight: Number.isFinite(weight) ? weight : 0, index };
    })
    .filter((x) => x.weight > 0)
    .sort((a, b) => b.weight - a.weight || a.index - b.index);
  return ranked.map((x) => x.lang).find(isLocale) ?? null;
}

export function negotiateLocale(cookieValue: string | undefined, acceptLanguage: string | null | undefined): Locale {
  if (isLocale(cookieValue)) return cookieValue;
  return matchAcceptLanguage(acceptLanguage) ?? DEFAULT_LOCALE;
}

/** Picks the translation of a `{ fr, en }` database field, falling back to French. */
export function localized(text: { fr: string; en: string }, locale: Locale): string {
  return (locale === "en" ? text.en : text.fr) || text.fr || text.en;
}

/** Same for translated lists, e.g. house rules. */
export function localizedList(list: { fr: string[]; en: string[] }, locale: Locale): string[] {
  const picked = locale === "en" ? list.en : list.fr;
  return picked.length > 0 ? picked : list.fr;
}
