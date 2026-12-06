/**
 * Reproducible demo seed. Run: `npm run db:seed` (or `npm run db:reset` = schema + seed).
 *
 * Idempotent: deletes the demo organization (everything cascades) and the demo auth
 * users, then recreates them. Safe by default: refuses to run against a non-local
 * database unless SEED_ALLOW_REMOTE=1 and SEED_DEMO_PASSWORD are set explicitly.
 */
import { eq } from "drizzle-orm";
import { createDb } from "../src/db/client";
import { organizations, partnerOffers, partners, profiles, properties, services, stays } from "../src/db/schema";
import { hashStayCode } from "../src/lib/codes";
import { createSupabaseAdminClient } from "../src/lib/supabase/admin";
import { DEMO_USERS, ORG, PARTNERS, PROPERTIES, SERVICES, STAYS, SUPPORT_WHATSAPP } from "./seed-data";

const LOCAL_DEFAULT_PASSWORD = "LocagaDemo-2026";

function config() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL missing (copy .env.example to .env.local)");
  const host = new URL(databaseUrl).hostname;
  const isLocal = host === "127.0.0.1" || host === "localhost";
  if (!isLocal && process.env.SEED_ALLOW_REMOTE !== "1") {
    throw new Error(`Refusing to seed non-local database (${host}). Set SEED_ALLOW_REMOTE=1 to confirm.`);
  }
  const password = process.env.SEED_DEMO_PASSWORD ?? (isLocal ? LOCAL_DEFAULT_PASSWORD : undefined);
  if (!password || password.length < 10) throw new Error("Set SEED_DEMO_PASSWORD (≥ 10 chars) to seed a remote database.");
  return { databaseUrl, password, isLocal, host };
}

async function main() {
  const { databaseUrl, password, isLocal, host } = config();
  const db = createDb(databaseUrl, { max: 1 });
  const supabase = createSupabaseAdminClient();
  console.log(`Seeding ${isLocal ? "LOCAL" : "REMOTE"} database at ${host}…`);

  // 1) Remove previous demo data and users
  await db.delete(organizations).where(eq(organizations.slug, ORG.slug));
  const { data: existing, error: listError } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  if (listError) throw listError;
  const demoEmails = new Set(DEMO_USERS.map((u) => u.email));
  for (const user of existing.users.filter((u) => u.email && demoEmails.has(u.email))) {
    const { error } = await supabase.auth.admin.deleteUser(user.id);
    if (error) throw error;
  }

  await db.transaction(async (tx) => {
    // 2) Organization
    const [org] = await tx.insert(organizations).values(ORG).returning();
    const orgId = org!.id;

    // 3) Properties
    const propertyIds = new Map<string, string>();
    for (const { key, ...p } of PROPERTIES) {
      const [row] = await tx.insert(properties).values({ ...p, organizationId: orgId, supportWhatsapp: SUPPORT_WHATSAPP }).returning({ id: properties.id });
      propertyIds.set(key, row!.id);
    }

    // 4) Services
    for (const s of SERVICES) {
      const { key, ...service } = s;
      void key; // fixture key is only used inside seed-data
      await tx.insert(services).values({ status: "published", ...service, organizationId: orgId });
    }

    // 5) Partners + offers
    const partnerIds = new Map<string, string>();
    for (const { key, offer, ...p } of PARTNERS) {
      const [row] = await tx.insert(partners).values({ ...p, organizationId: orgId }).returning({ id: partners.id });
      partnerIds.set(key, row!.id);
      await tx.insert(partnerOffers).values({ ...offer, image: p.image, organizationId: orgId, partnerId: row!.id });
    }

    // 6) Stays (valid from yesterday to +5 days, so the demo always works right after a reseed)
    const now = Date.now();
    for (const s of STAYS) {
      await tx.insert(stays).values({
        organizationId: orgId,
        propertyId: propertyIds.get(s.property)!,
        codeHash: hashStayCode(s.code),
        label: s.label,
        startsAt: new Date(now - 86_400_000),
        endsAt: new Date(now + 5 * 86_400_000),
      });
    }

    // 7) Auth users + profiles
    for (const u of DEMO_USERS) {
      const { data, error } = await supabase.auth.admin.createUser({
        email: u.email,
        password,
        email_confirm: true,
        user_metadata: { display_name: u.displayName },
      });
      if (error || !data.user) throw error ?? new Error(`Could not create ${u.email}`);
      await tx.insert(profiles).values({
        userId: data.user.id,
        organizationId: orgId,
        role: u.role,
        partnerId: u.role === "partner" ? partnerIds.get(u.partner!)! : null,
        displayName: u.displayName,
      });
    }
  });

  console.log("\n✔ Demo data ready");
  console.log("  Accounts (password:", isLocal && !process.env.SEED_DEMO_PASSWORD ? LOCAL_DEFAULT_PASSWORD : "<SEED_DEMO_PASSWORD>", ")");
  for (const u of DEMO_USERS) console.log(`   - ${u.role.padEnd(7)} ${u.email}`);
  console.log("  Guest pages:");
  for (const p of PROPERTIES) console.log(`   - /p/${p.publicSlug}  ${p.name} [${p.status}]`);
  console.log("  Stay codes:", STAYS.map((s) => `${s.code} (${s.property})`).join(", "));

  await db.$client.end();
}

main().catch((err) => {
  console.error("✖ Seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
