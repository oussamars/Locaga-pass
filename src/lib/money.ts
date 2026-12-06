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
