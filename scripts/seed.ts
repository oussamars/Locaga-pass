/**
 * Reproducible demo seed. Run: `npm run db:seed` (or `npm run db:reset` = schema + seed).
 *
 * Idempotent: deletes the demo organization (everything cascades) and the demo auth
 * users, then recreates them. Safe by default: refuses to run against a non-local
 * database unless SEED_ALLOW_REMOTE=1 and SEED_DEMO_PASSWORD are set explicitly.
 */
import { eq, sql } from "drizzle-orm";
import { createDb } from "../src/db/client";
import { describeDatabaseUrl, describeDbError } from "../src/db/connection";
import { localPlaces, organizations, profiles, properties, rateLimits, services } from "../src/db/schema";
import { createSupabaseAdminClient } from "../src/lib/supabase/admin";
import { DEMO_USERS, MARGIN_BPS_BY_CATEGORY, ORG, PROPERTIES, SERVICES, SUPPORT_WHATSAPP } from "./seed-data";
import { HISTORY_DAYS, seedHistory } from "./seed-history";
import { LOCAL_PLACES } from "./seed-local-places";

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

  // The seed talks to TWO services: Postgres (DATABASE_URL) and Supabase Auth
  // (NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SECRET_KEY). Values missing from the command
  // line silently fall back to .env.local (local!), so check they point to the same place.
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const supabaseHost = supabaseUrl ? new URL(supabaseUrl).hostname : "";
  const supabaseIsLocal = supabaseHost === "127.0.0.1" || supabaseHost === "localhost";
  if (isLocal !== supabaseIsLocal) {
    throw new Error(
      `DATABASE_URL is ${isLocal ? "local" : "remote"} but NEXT_PUBLIC_SUPABASE_URL is ${supabaseIsLocal ? "local" : "remote"} (${supabaseHost || "missing"}). ` +
        "Pass DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY together (a missing one falls back to .env.local).",
    );
  }
  const info = describeDatabaseUrl(databaseUrl);
  const poolerRef = info.user.startsWith("postgres.") ? info.user.slice("postgres.".length) : null;
  const apiRef = supabaseHost.endsWith(".supabase.co") ? supabaseHost.split(".")[0] : null;
  if (poolerRef && apiRef && poolerRef !== apiRef) {
    throw new Error(`DATABASE_URL belongs to project "${poolerRef}" but NEXT_PUBLIC_SUPABASE_URL to "${apiRef}". Use the same project for both.`);
  }
  return { databaseUrl, password, isLocal, host, info };
}

async function main() {
  const { databaseUrl, password, isLocal, host, info } = config();
  console.log(`Seeding ${isLocal ? "LOCAL" : "REMOTE"} database at ${host}…`);
  console.log(
    `  target: ${info.host}:${info.port} · user ${info.user} · db ${info.database}` +
      (info.isSupabasePooler ? ` · Supabase pooler (${info.poolerMode ?? "unknown"} mode)` : "") +
      ` · TLS ${info.sslmode ?? (isLocal ? "off (local)" : "required")}`,
  );
  for (const w of info.warnings) console.warn(`  ⚠ ${w}`);

  const db = createDb(databaseUrl, { max: 1 });
  // Preflight: prove the connection works before any write, with a readable error.
  try {
    const [row] = await db.execute<{ who: string; orgs: number }>(sql`select current_user as who, (select count(*)::int from organizations) as orgs`);
    console.log(`  connected as ${row?.who}; organizations table reachable (${row?.orgs} row(s)).`);
  } catch (error) {
    const err = new Error("Preflight connection check failed (nothing was changed).");
    (err as Error & { cause?: unknown }).cause = error;
    throw err;
  }
  const supabase = createSupabaseAdminClient();

  // 1) Remove previous demo data and users
  await db.delete(organizations).where(eq(organizations.slug, ORG.slug));
  // Rate-limit counters are transient: a reseed (e.g. the morning of the demo) also
  // clears limits left over from rehearsals.
  await db.delete(rateLimits);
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
    const serviceRows = [];
    for (const s of SERVICES) {
      const { key, ...service } = s;
      void key; // fixture key is only used inside seed-data
      const [row] = await tx
        .insert(services)
        .values({ status: "published", marginBps: MARGIN_BPS_BY_CATEGORY[service.category], ...service, organizationId: orgId })
        .returning({
          id: services.id,
          category: services.category,
          priceFromMinor: services.priceFromMinor,
          priceUnit: services.priceUnit,
          discountBps: services.discountBps,
          marginBps: services.marginBps,
          status: services.status,
          attributes: services.attributes,
        });
      serviceRows.push(row!);
    }

    // Local guide places
    await tx.insert(localPlaces).values(LOCAL_PLACES.map((p) => ({ ...p, organizationId: orgId })));

    // 4b) Demo history for the analytics dashboard (deterministic, fictional guests)
    const historyStats = await seedHistory(tx, {
      organizationId: orgId,
      properties: [
        { id: propertyIds.get("ocean")!, weight: 1 },
        { id: propertyIds.get("terrace")!, weight: 0.6 },
      ],
      services: serviceRows,
    });
    console.log(`  History: ${HISTORY_DAYS} days, ${historyStats.events} analytics events, ${historyStats.requests} requests`);

    // 5) Auth users + profiles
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
        displayName: u.displayName,
      });
    }
  });

  console.log("\n✔ Demo data ready");
  console.log("  Accounts (password:", isLocal && !process.env.SEED_DEMO_PASSWORD ? LOCAL_DEFAULT_PASSWORD : "<SEED_DEMO_PASSWORD>", ")");
  for (const u of DEMO_USERS) console.log(`   - ${u.role.padEnd(7)} ${u.email}`);
  console.log("  Guest pages:");
  for (const p of PROPERTIES) console.log(`   - /p/${p.publicSlug}  ${p.name} [${p.status}]`);

  await db.$client.end();
}

main().catch((err) => {
  // Drizzle wraps the real PostgreSQL / network error in `cause`: print the whole chain,
  // with every known secret masked.
  const secrets = [process.env.SUPABASE_SECRET_KEY, process.env.SEED_DEMO_PASSWORD];
  try {
    secrets.push(decodeURIComponent(new URL(process.env.DATABASE_URL ?? "").password));
  } catch {
    // not a URL: nothing to add
  }
  console.error("✖ Seed failed:");
  for (const line of describeDbError(err, secrets)) console.error(`  ${line}`);
  process.exit(1);
});
