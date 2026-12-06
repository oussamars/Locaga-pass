/**
 * Money rules (ADR-003).
 * - Amounts are integer MAD centimes ("minor units"): 450.00 MAD = 45_000.
 * - Rates are basis points: 1000 bps = 10 %.
 * - Rounding: half-up to the nearest centime, done once per computed value.
 * - Pure functions only: the server calls these; the client never sends results.
 */

export const BPS_SCALE = 10_000;
/** 1,000,000.00 MAD — far above any realistic guest bill; guards against typos/abuse. */
export const MAX_TRANSACTION_MINOR = 100_000_000;

export type CommissionRule =
  | { type: "percent"; bps: number }
  | { type: "fixed"; amountMinor: number };

export type RedemptionAmounts = {
  originalMinor: number;
  discountMinor: number;
  customerPaysMinor: number;
  /** Owed to LOCAGA by the merchant (earned, not yet collected). */
  commissionMinor: number;
  /** What the merchant keeps before its own costs. */
  merchantNetMinor: number;
};

export function assertMinorAmount(value: number, { allowZero = false } = {}): void {
  if (!Number.isSafeInteger(value) || value < (allowZero ? 0 : 1) || value > MAX_TRANSACTION_MINOR) {
    throw new RangeError(`Invalid amount in minor units: ${value}`);
  }
}

export function assertBps(value: number): void {
  if (!Number.isInteger(value) || value < 0 || value > BPS_SCALE) {
    throw new RangeError(`Invalid rate in basis points: ${value}`);
  }
}

/** amount × bps / 10000, rounded half-up. Safe: max 1e8 × 1e4 = 1e12 < 2^53. */
export function percentOf(amountMinor: number, bps: number): number {
  return Math.floor((amountMinor * bps + BPS_SCALE / 2) / BPS_SCALE);
}

/**
 * Coupon redemption math. Commission is calculated on the amount the customer
 * actually pays (after discount), as agreed in the PRD example.
 */
export function computeRedemption(
  originalMinor: number,
  discountBps: number,
  commission: CommissionRule,
): RedemptionAmounts {
  assertMinorAmount(originalMinor);
  assertBps(discountBps);

  const discountMinor = percentOf(originalMinor, discountBps);
  const customerPaysMinor = originalMinor - discountMinor;

  let commissionMinor: number;
  if (commission.type === "percent") {
    assertBps(commission.bps);
    commissionMinor = percentOf(customerPaysMinor, commission.bps);
  } else {
    assertMinorAmount(commission.amountMinor, { allowZero: true });
    // A fixed referral fee can never exceed what was paid.
    commissionMinor = Math.min(commission.amountMinor, customerPaysMinor);
  }

  return {
    originalMinor,
    discountMinor,
    customerPaysMinor,
    commissionMinor,
    merchantNetMinor: customerPaysMinor - commissionMinor,
  };
}

/**
 * Parses a user-typed MAD amount ("450", "19.99", "1 250,50") into minor units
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
