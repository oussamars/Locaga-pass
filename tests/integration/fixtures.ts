import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { createDb, type Database } from "@/db/client";
import { organizations, properties } from "@/db/schema";
import { newPublicSlug } from "@/lib/codes";

/** Integration tests need the local Supabase stack (`npm run db:start`) and .env.local. */
export const hasDatabase = Boolean(process.env.DATABASE_URL);

export function testDb(): Database {
  return createDb(process.env.DATABASE_URL!, { max: 20 });
}

const t = (fr: string) => ({ fr, en: fr });

/** Creates an isolated organization with one published property. Delete it with deleteTenant(). */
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
  return { org: org!, property: property! };
}

export type Tenant = Awaited<ReturnType<typeof createTenant>>;

/** Cascades to every row of the organization. */
export async function deleteTenant(db: Database, orgId: string) {
  await db.delete(organizations).where(eq(organizations.id, orgId));
}
