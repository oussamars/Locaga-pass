/**
 * Money rules (ADR-003).
 * - Amounts are integer MAD centimes ("minor units"): 450.00 MAD = 45_000.
 * - Pure functions only: the server computes and validates amounts; the client
 *   never sends prices, only quantities and identifiers.
 */

/** 1,000,000.00 MAD — far above any realistic service sale; guards against typos/abuse. */
export const MAX_TRANSACTION_MINOR = 100_000_000;

export function assertMinorAmount(value: number, { allowZero = false } = {}): void {
  if (!Number.isSafeInteger(value) || value < (allowZero ? 0 : 1) || value > MAX_TRANSACTION_MINOR) {
    throw new RangeError(`Invalid amount in minor units: ${value}`);
  }
}

/**
 * Parses a staff-typed MAD amount ("450", "19.99", "1 250,50") into minor units
 * using string arithmetic, so 0.1 never becomes 0.1000000001.
 */
export function madToMinor(input: string): number {
  const normalized = input.trim().replace(/[\s  ]/g, "").replace(",", ".");
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(normalized);
  if (!match?.[1]) throw new RangeError(`Invalid MAD amount: ${JSON.stringify(input)}`);
  const minor = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  if (!Number.isSafeInteger(minor)) throw new RangeError(`Invalid MAD amount: ${JSON.stringify(input)}`);
  return minor;
}

const NBSP = " ";

/** Highest discount staff can set (50 %): a guard against typos like 100 or 1000. */
export const MAX_DISCOUNT_BPS = 5_000;

export function assertDiscountBps(bps: number): void {
  if (!Number.isSafeInteger(bps) || bps < 0 || bps > MAX_DISCOUNT_BPS) throw new RangeError(`Invalid discount in basis points: ${bps}`);
}

/**
 * Price after a percentage discount, in minor units. The discount itself is rounded
 * half-up to the centime: 38_000 at 10 % (1_000 bps) → 34_200; 333 at 15 % → 283.
 */
export function applyDiscount(minor: number, bps: number): number {
  assertMinorAmount(minor, { allowZero: true });
  assertDiscountBps(bps);
  const discount = Math.floor((minor * bps + 5_000) / 10_000);
  return minor - discount;
}

/** A margin is a share of the amount paid: 0 to 100 %. */
export const MAX_MARGIN_BPS = 10_000;

/**
 * What LOCAGA keeps from a sale: `minor` × margin, rounded half-up to the centime
 * (same rounding as discounts). 180_000 at 20 % → 36_000; 333 at 15 % → 50.
 * Must match the SQL in src/server/analytics.ts: (amount * bps + 5000) / 10000.
 */
export function marginAmount(minor: number, bps: number): number {
  assertMinorAmount(minor, { allowZero: true });
  if (!Number.isSafeInteger(bps) || bps < 0 || bps > MAX_MARGIN_BPS) throw new RangeError(`Invalid margin in basis points: ${bps}`);
  return Math.floor((minor * bps + 5_000) / 10_000);
}

/**
 * Parses a staff-typed percentage ("10", "12,5", "12.50 %") into basis points with
 * string arithmetic (12.5 % → 1_250). Empty means no discount (0).
 * `max` defaults to the discount ceiling (50 %); margins pass MAX_MARGIN_BPS.
 */
export function percentToBps(input: string, max = MAX_DISCOUNT_BPS): number {
  const normalized = input.trim().replace(/[\s\u00a0\u202f%]/g, "").replace(",", ".");
  if (normalized === "") return 0;
  const match = /^(\d{1,3})(?:\.(\d{1,2}))?$/.exec(normalized);
  if (!match?.[1]) throw new RangeError(`Invalid percentage: ${JSON.stringify(input)}`);
  const bps = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  if (bps > max) throw new RangeError(`Percentage above ${max / 100} %: ${JSON.stringify(input)}`);
  return bps;
}

/** 1_000 → "10 %", 1_250 → "12,5 %" (French style, non-breaking space before %). */
export function formatPercent(bps: number): string {
  const whole = Math.floor(bps / 100);
  const rest = bps % 100;
  const decimals = rest === 0 ? "" : `,${String(rest).padStart(2, "0").replace(/0$/, "")}`;
  return `${whole}${decimals}${NBSP}%`;
}

/** 45_000 → "450,00 MAD" (non-breaking spaces so amounts never wrap). */
export function formatMad(minor: number, { cents = true }: { cents?: boolean } = {}): string {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  const units = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  const decimals = cents ? `,${String(abs % 100).padStart(2, "0")}` : "";
  return `${sign}${units}${decimals}${NBSP}MAD`;
}
