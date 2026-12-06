import "server-only";
import { and, eq, gt, sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { coupons, partnerOffers, redemptions } from "@/db/schema";
import { normalizeCode } from "@/lib/codes";
import { assertMinorAmount, computeRedemption, type CommissionRule, type RedemptionAmounts } from "@/lib/money";

/**
 * Coupon validation & redemption for partner merchants.
 *
 * Security model
 * - The caller passes the merchant identity resolved on the server (requireRole),
 *   never values from the request body.
 * - A coupon of another merchant, an unknown code and a voided coupon all return the
 *   same "invalid" reason, so a merchant can't probe other merchants' codes.
 * - Amounts are recomputed here from the offer stored in the database; the client
 *   only sends the coupon code and the bill amount.
 */

export type MerchantScope = { organizationId: string; partnerId: string; userId: string };

export type CouponFailure = "invalid" | "expired" | "already_redeemed" | "invalid_amount";

export type PreviewResult =
  | { ok: true; couponId: string; offerTitle: { fr: string; en: string }; expiresAt: Date; amounts: RedemptionAmounts }
  | { ok: false; reason: CouponFailure };

export type RedeemResult =
  | { ok: true; redemptionId: string; amounts: RedemptionAmounts }
  | { ok: false; reason: CouponFailure };

type OfferTerms = {
  discountBps: number;
  commissionType: "percent" | "fixed";
  commissionBps: number | null;
  commissionFixedMinor: number | null;
};

export function commissionRuleOf(terms: OfferTerms): CommissionRule {
  if (terms.commissionType === "percent") {
    if (terms.commissionBps === null) throw new Error("Offer has percent commission without a rate");
    return { type: "percent", bps: terms.commissionBps };
  }
  if (terms.commissionFixedMinor === null) throw new Error("Offer has fixed commission without an amount");
  return { type: "fixed", amountMinor: terms.commissionFixedMinor };
}

function isValidAmount(originalMinor: number): boolean {
  try {
    assertMinorAmount(originalMinor);
    return true;
  } catch {
    return false;
  }
}

/** Explains why a coupon can't be used (called only after the atomic update failed). */
async function diagnose(db: Pick<Database, "select">, scope: MerchantScope, code: string, now: Date): Promise<CouponFailure> {
  const [row] = await db
    .select({ status: coupons.status, expiresAt: coupons.expiresAt })
    .from(coupons)
    .where(and(eq(coupons.code, code), eq(coupons.organizationId, scope.organizationId), eq(coupons.partnerId, scope.partnerId)))
    .limit(1);
  if (!row || row.status === "void") return "invalid";
  if (row.status === "redeemed") return "already_redeemed";
  if (row.expiresAt <= now) return "expired";
  return "invalid";
}

/** Read-only check used by the merchant screen before confirming. */
export async function previewRedemption(
  db: Database,
  scope: MerchantScope,
  input: { code: string; originalMinor: number },
  now = new Date(),
): Promise<PreviewResult> {
  if (!isValidAmount(input.originalMinor)) return { ok: false, reason: "invalid_amount" };
  const code = normalizeCode(input.code);

  const [row] = await db
    .select({
      couponId: coupons.id,
      status: coupons.status,
      expiresAt: coupons.expiresAt,
      title: partnerOffers.title,
      discountBps: partnerOffers.discountBps,
      commissionType: partnerOffers.commissionType,
      commissionBps: partnerOffers.commissionBps,
      commissionFixedMinor: partnerOffers.commissionFixedMinor,
    })
    .from(coupons)
    .innerJoin(partnerOffers, eq(partnerOffers.id, coupons.offerId))
    .where(and(eq(coupons.code, code), eq(coupons.organizationId, scope.organizationId), eq(coupons.partnerId, scope.partnerId)))
    .limit(1);

  if (!row || row.status === "void") return { ok: false, reason: "invalid" };
  if (row.status === "redeemed") return { ok: false, reason: "already_redeemed" };
  if (row.expiresAt <= now) return { ok: false, reason: "expired" };

  return {
    ok: true,
    couponId: row.couponId,
    offerTitle: row.title,
    expiresAt: row.expiresAt,
    amounts: computeRedemption(input.originalMinor, row.discountBps, commissionRuleOf(row)),
  };
}

/**
 * Atomically redeems a coupon and records the commission receivable.
 * Safe under concurrency: of N simultaneous calls for the same coupon, exactly one succeeds.
 */
export async function redeemCoupon(
  db: Database,
  scope: MerchantScope,
  input: { code: string; originalMinor: number },
  now = new Date(),
): Promise<RedeemResult> {
  // Validate BEFORE touching the coupon, so a typo in the amount never burns it.
  if (!isValidAmount(input.originalMinor)) return { ok: false, reason: "invalid_amount" };
  const code = normalizeCode(input.code);

  return db.transaction(async (tx) => {
    // 1) Claim the coupon. Postgres row-locks it; concurrent transactions re-check the
    //    WHERE clause after the first commits and find status <> 'issued' → 0 rows.
    const [claimed] = await tx
      .update(coupons)
      .set({ status: "redeemed", redeemedAt: now })
      .where(
        and(
          eq(coupons.code, code),
          eq(coupons.organizationId, scope.organizationId),
          eq(coupons.partnerId, scope.partnerId),
          eq(coupons.status, "issued"),
          gt(coupons.expiresAt, now),
        ),
      )
      .returning({ id: coupons.id, offerId: coupons.offerId });

    if (!claimed) return { ok: false as const, reason: await diagnose(tx, scope, code, now) };

    // 2) Recompute amounts from the offer terms stored in the database.
    const [offer] = await tx
      .select({
        discountBps: partnerOffers.discountBps,
        commissionType: partnerOffers.commissionType,
        commissionBps: partnerOffers.commissionBps,
        commissionFixedMinor: partnerOffers.commissionFixedMinor,
      })
      .from(partnerOffers)
      .where(eq(partnerOffers.id, claimed.offerId))
      .limit(1);
    if (!offer) throw new Error("Coupon references a missing offer");

    const amounts = computeRedemption(input.originalMinor, offer.discountBps, commissionRuleOf(offer));

    // 3) Record the redemption (UNIQUE coupon_id = second guard against double use).
    const [redemption] = await tx
      .insert(redemptions)
      .values({
        organizationId: scope.organizationId,
        couponId: claimed.id,
        partnerId: scope.partnerId,
        redeemedBy: scope.userId,
        originalMinor: amounts.originalMinor,
        discountMinor: amounts.discountMinor,
        customerPaysMinor: amounts.customerPaysMinor,
        commissionMinor: amounts.commissionMinor,
        terms: offer,
        createdAt: now,
      })
      .returning({ id: redemptions.id });
    if (!redemption) throw new Error("Redemption insert returned no row");

    return { ok: true as const, redemptionId: redemption.id, amounts };
  });
}

/** Sum of commissions per status for an organization (used by dashboards). */
export async function commissionTotals(db: Database, organizationId: string) {
  const rows = await db
    .select({
      status: redemptions.commissionStatus,
      totalMinor: sql<number>`coalesce(sum(${redemptions.commissionMinor}), 0)::int`,
    })
    .from(redemptions)
    .where(eq(redemptions.organizationId, organizationId))
    .groupBy(redemptions.commissionStatus);
  return {
    receivableMinor: rows.find((r) => r.status === "receivable")?.totalMinor ?? 0,
    collectedMinor: rows.find((r) => r.status === "collected")?.totalMinor ?? 0,
  };
}
