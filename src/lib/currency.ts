/**
 * Guest display currency. MAD is the only currency used for storage, estimates, requests and
 * the admin; EUR and USD are approximate amounts shown NEXT TO the MAD price.
 * Pure functions, integer arithmetic only (see money.ts).
 */
export const CURRENCIES = ["MAD", "EUR", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];
export const DEFAULT_CURRENCY: Currency = "MAD";
export const CURRENCY_COOKIE = "lp_cur";

/**
 * Reference rates: MAD centimes for 1 unit of the foreign currency.
 * Source: Bank Al-Maghrib, "Cours de référence", 31/12/2026: 1 EUR = 10.8698 MAD,
 * 1 USD = 10.2740 MAD, rounded to the centime.
 * https://www.bkam.ma/Marches/Principaux-indicateurs/Marche-des-changes/Cours-de-change/Cours-de-reference
 * Updated by hand: amounts are rounded to whole units, so small moves barely show.
 */
export const MAD_CENTIMES_PER_UNIT: Record<Exclude<Currency, "MAD">, number> = { EUR: 1_087, USD: 1_027 };

const NBSP = "\u00a0";

export function isCurrency(value: unknown): value is Currency {
  return typeof value === "string" && (CURRENCIES as readonly string[]).includes(value);
}

/** Cookie value → currency; anything missing or unknown means MAD. */
export function parseCurrency(value: unknown): Currency {
  return isCurrency(value) ? value : DEFAULT_CURRENCY;
}

/**
 * Whole euros or dollars for an amount in MAD centimes, rounded half-up, at least 1.
 * Null when there is nothing to convert: MAD chosen, or no positive amount.
 */
export function approxUnits(minor: number, currency: Currency): number | null {
  if (currency === "MAD" || !Number.isSafeInteger(minor) || minor <= 0) return null;
  const rate = MAD_CENTIMES_PER_UNIT[currency];
  // Integer half-up: the remainder decides, so no fraction is ever rounded as a float.
  const rest = minor % rate;
  const whole = (minor - rest) / rate;
  return Math.max(1, rest * 2 >= rate ? whole + 1 : whole);
}

/** "≈ 32 €" (FR) / "≈ €32" (EN) for a MAD amount in centimes; null when the guest's currency is MAD. */
export function formatApprox(minor: number, currency: Currency, locale: string): string | null {
  const units = approxUnits(minor, currency);
  if (units === null) return null;
  const english = locale === "en";
  const digits = units.toString().replace(/\B(?=(\d{3})+(?!\d))/g, english ? "," : NBSP);
  if (english) return `≈${NBSP}${currency === "EUR" ? "€" : "$"}${digits}`;
  return `≈${NBSP}${digits}${NBSP}${currency === "EUR" ? "€" : "$US"}`;
}
