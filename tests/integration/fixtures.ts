import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { createDb, type Database } from "@/db/client";
import { coupons, organizations, partnerOffers, partners, properties, stays } from "@/db/schema";
import { hashStayCode, newCouponCode, newPublicSlug, newStayCode } from "@/lib/codes";

/** Integration tests need the local Supabase stack (`npm run db:start`) and .env.local. */
export const hasDatabase = Boolean(process.env.DATABASE_URL);

export function testDb(): Database {
  return createDb(process.env.DATABASE_URL!, { max: 20 });
}

const t = (fr: string) => ({ fr, en: fr });

/** Creates an isolated organization with one property, two partners and an active stay. */
export async function createTenant(db: Database) {
  const [org] = await db
    .insert(organizations)
    .values({ slug: `test-${randomUUID()}`, name: "Test org" })
    .returning();
  const [property] = await db
    .insert(properties)
    .values({
      organizationId: org!.id,
      publicSlug: newPublicSlug(),
      name: "Test property",
      neighborhood: "Marina",
      status: "published",
      welcome: t("Bienvenue"),
      guide: { houseRules: { fr: [], en: [] }, checkoutSteps: { fr: [], en: [] }, parking: t(""), appliances: { fr: [], en: [] }, contacts: [] },
      supportWhatsapp: "+212600000000",
    })
    .returning();
  const [partnerA, partnerB] = await db
    .insert(partners)
    .values([
      { organizationId: org!.id, name: "Restaurant A", category: "restaurant", description: t("A") },
      { organizationId: org!.id, name: "Spa B", category: "spa", description: t("B") },
    ])
    .returning();
  const [offer] = await db
    .insert(partnerOffers)
    .values({
      organizationId: org!.id,
      partnerId: partnerA!.id,
      title: t("-10 %"),
      description: t("Offre test"),
      discountBps: 1000,
      commissionType: "percent",
      commissionBps: 1000,
    })
    .returning();
  const now = Date.now();
  const [stay] = await db
    .insert(stays)
    .values({
      organizationId: org!.id,
      propertyId: property!.id,
      codeHash: hashStayCode(newStayCode()),
      label: "Test stay",
      startsAt: new Date(now - 86_400_000),
      endsAt: new Date(now + 4 * 86_400_000),
    })
    .returning();

  return { org: org!, property: property!, partnerA: partnerA!, partnerB: partnerB!, offer: offer!, stay: stay! };
}

export type Tenant = Awaited<ReturnType<typeof createTenant>>;

/** Issues a coupon directly (the guest-facing issuance flow arrives in M7). */
export async function issueCoupon(db: Database, tenant: Tenant, { expiresInMs = 86_400_000, stayId }: { expiresInMs?: number; stayId?: string } = {}) {
  let sid = stayId;
  if (!sid) {
    // one coupon per (stay, offer): create a fresh stay each time unless one is given
    const [stay] = await db
      .insert(stays)
      .values({
        organizationId: tenant.org.id,
        propertyId: tenant.property.id,
        codeHash: hashStayCode(newStayCode()),
        label: "Extra test stay",
        startsAt: new Date(Date.now() - 86_400_000),
        endsAt: new Date(Date.now() + 86_400_000),
      })
      .returning();
    sid = stay!.id;
  }
  const [coupon] = await db
    .insert(coupons)
    .values({
      organizationId: tenant.org.id,
      offerId: tenant.offer.id,
      partnerId: tenant.offer.partnerId,
      stayId: sid,
      propertyId: tenant.property.id,
      code: newCouponCode(),
      expiresAt: new Date(Date.now() + expiresInMs),
    })
    .returning();
  return coupon!;
}

export async function deleteTenant(db: Database, orgId: string) {
  await db.delete(organizations).where(eq(organizations.id, orgId));
}
