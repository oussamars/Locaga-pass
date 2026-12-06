import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/db/client";
import { coupons, redemptions } from "@/db/schema";
import { commissionTotals, previewRedemption, redeemCoupon, type MerchantScope } from "@/server/coupons";
import { createTenant, deleteTenant, hasDatabase, issueCoupon, testDb, type Tenant } from "./fixtures";

describe.skipIf(!hasDatabase)("coupon redemption (integration, local Postgres)", () => {
  let db: Database;
  let tenant: Tenant;
  let merchantA: MerchantScope;
  let merchantB: MerchantScope;

  beforeAll(async () => {
    db = testDb();
    tenant = await createTenant(db);
    merchantA = { organizationId: tenant.org.id, partnerId: tenant.partnerA.id, userId: randomUUID() };
    merchantB = { organizationId: tenant.org.id, partnerId: tenant.partnerB.id, userId: randomUUID() };
  });

  afterAll(async () => {
    await deleteTenant(db, tenant.org.id);
    await db.$client.end();
  });

  it("previews then redeems the PRD example: 500 MAD → pays 450, commission 45", async () => {
    const coupon = await issueCoupon(db, tenant);

    const preview = await previewRedemption(db, merchantA, { code: coupon.code.toLowerCase(), originalMinor: 50_000 });
    expect(preview).toMatchObject({ ok: true, amounts: { customerPaysMinor: 45_000, commissionMinor: 4_500 } });

    const result = await redeemCoupon(db, merchantA, { code: coupon.code, originalMinor: 50_000 });
    expect(result).toMatchObject({ ok: true, amounts: { discountMinor: 5_000, customerPaysMinor: 45_000, commissionMinor: 4_500 } });

    const [row] = await db.select().from(redemptions).where(eq(redemptions.couponId, coupon.id));
    expect(row).toMatchObject({ commissionMinor: 4_500, commissionStatus: "receivable", terms: { discountBps: 1000, commissionBps: 1000 } });
    const [after] = await db.select().from(coupons).where(eq(coupons.id, coupon.id));
    expect(after?.status).toBe("redeemed");
  });

  it("refuses a second redemption of the same coupon", async () => {
    const coupon = await issueCoupon(db, tenant);
    expect((await redeemCoupon(db, merchantA, { code: coupon.code, originalMinor: 10_000 })).ok).toBe(true);
    expect(await redeemCoupon(db, merchantA, { code: coupon.code, originalMinor: 10_000 })).toEqual({ ok: false, reason: "already_redeemed" });
    expect(await previewRedemption(db, merchantA, { code: coupon.code, originalMinor: 10_000 })).toEqual({ ok: false, reason: "already_redeemed" });
  });

  it("treats another merchant's coupon exactly like an unknown code", async () => {
    const coupon = await issueCoupon(db, tenant);
    expect(await redeemCoupon(db, merchantB, { code: coupon.code, originalMinor: 10_000 })).toEqual({ ok: false, reason: "invalid" });
    expect(await redeemCoupon(db, merchantA, { code: "LOC-XXXX-XXXX", originalMinor: 10_000 })).toEqual({ ok: false, reason: "invalid" });
    // still usable by its real merchant
    expect((await redeemCoupon(db, merchantA, { code: coupon.code, originalMinor: 10_000 })).ok).toBe(true);
  });

  it("isolates organizations: a merchant scope from another org can't redeem", async () => {
    const coupon = await issueCoupon(db, tenant);
    const otherOrg = { ...merchantA, organizationId: randomUUID() };
    expect(await redeemCoupon(db, otherOrg, { code: coupon.code, originalMinor: 10_000 })).toEqual({ ok: false, reason: "invalid" });
  });

  it("refuses expired coupons", async () => {
    const coupon = await issueCoupon(db, tenant, { expiresInMs: -60_000 });
    expect(await redeemCoupon(db, merchantA, { code: coupon.code, originalMinor: 10_000 })).toEqual({ ok: false, reason: "expired" });
  });

  it("never burns a coupon on an invalid amount", async () => {
    const coupon = await issueCoupon(db, tenant);
    for (const bad of [0, -5, 12.5, Number.NaN, 1e12]) {
      expect(await redeemCoupon(db, merchantA, { code: coupon.code, originalMinor: bad })).toEqual({ ok: false, reason: "invalid_amount" });
    }
    const [row] = await db.select().from(coupons).where(eq(coupons.id, coupon.id));
    expect(row?.status).toBe("issued");
  });

  it("10 concurrent redemptions of one coupon → exactly 1 success and 1 redemption row", async () => {
    const coupon = await issueCoupon(db, tenant);
    const results = await Promise.all(
      Array.from({ length: 10 }, () => redeemCoupon(db, merchantA, { code: coupon.code, originalMinor: 20_000 })),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok).every((r) => !r.ok && r.reason === "already_redeemed")).toBe(true);
    const rows = await db.select().from(redemptions).where(eq(redemptions.couponId, coupon.id));
    expect(rows).toHaveLength(1);
  });

  it("aggregates commission receivable for the organization", async () => {
    const totals = await commissionTotals(db, tenant.org.id);
    // Successful redemptions in this file: PRD example (4500) + two 100 MAD bills (2 × 900;
    // the cross-org attempt was refused) + the single concurrent winner on 200 MAD (1800).
    expect(totals).toEqual({ receivableMinor: 4_500 + 2 * 900 + 1_800, collectedMinor: 0 });
  });
});
