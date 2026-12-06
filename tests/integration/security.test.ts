import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/db/client";
import { authorize } from "@/lib/authz";
import { getActorByUserId } from "@/server/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createTenant, deleteTenant, hasDatabase, testDb, type Tenant } from "./fixtures";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Calls Supabase's auto-generated REST API exactly like a browser would. */
async function rest(path: string, init: RequestInit = {}) {
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: PUBLISHABLE_KEY!, "Content-Type": "application/json", ...init.headers },
  });
}

const TABLES = [
  "organizations",
  "profiles",
  "properties",
  "services",
  "service_requests",
  "request_status_events",
  "analytics_events",
  "rate_limits",
];

describe.skipIf(!hasDatabase)("RLS: browser keys can't touch application data", () => {
  let db: Database;
  let tenant: Tenant;

  beforeAll(async () => {
    db = testDb();
    tenant = await createTenant(db); // guarantees rows exist in several tables
  });
  afterAll(async () => {
    await deleteTenant(db, tenant.org.id);
    await db.$client.end();
  });

  it.each(TABLES)("SELECT on %s returns no rows", async (table) => {
    const res = await rest(`${table}?select=*&limit=5`);
    // RLS without policies → 200 with an empty list (or an error) — never data.
    if (res.ok) expect(await res.json()).toEqual([]);
    else expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it("INSERT through the REST API is refused", async () => {
    const res = await rest("organizations", { method: "POST", body: JSON.stringify({ slug: "hacker", name: "x" }) });
    expect(res.ok).toBe(false);
  });

  it("UPDATE through the REST API changes nothing", async () => {
    const res = await rest(`properties?id=eq.${tenant.property.id}`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ name: "Hacked" }),
    });
    if (res.ok) expect(await res.json()).toEqual([]);
    const [row] = await db.query.properties.findMany({ where: (p, { eq }) => eq(p.id, tenant.property.id) });
    expect(row?.name).toBe("Test property");
  });
});

describe.skipIf(!hasDatabase)("seeded accounts resolve to the right role (requires `npm run db:seed`)", () => {
  let db: Database;
  beforeAll(() => {
    db = testDb();
  });
  afterAll(async () => {
    await db.$client.end();
  });

  async function actorFor(email: string) {
    const admin = createSupabaseAdminClient();
    const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
    const user = data.users.find((u) => u.email === email);
    expect(user, `${email} exists — run npm run db:seed`).toBeDefined();
    return getActorByUserId(db, user!.id);
  }

  it("admin@locaga.demo resolves to an admin of the LOCAGA organization", async () => {
    const actor = await actorFor("admin@locaga.demo");
    expect(actor).toMatchObject({ role: "admin", displayName: "Équipe LOCAGA" });
    expect(authorize(actor, ["admin"])).toBe("ok");
  });

  it("a Supabase account without an app profile has no access", async () => {
    const admin = createSupabaseAdminClient();
    const email = `no-profile-${Date.now()}@locaga.test`;
    const { data } = await admin.auth.admin.createUser({ email, password: "no-profile-pass-123", email_confirm: true });
    try {
      const actor = await getActorByUserId(db, data.user!.id);
      expect(actor).toBeNull();
      expect(authorize(actor, ["admin"])).toBe("unauthenticated");
    } finally {
      await admin.auth.admin.deleteUser(data.user!.id);
    }
  });

  it("an unknown user id has no actor", async () => {
    expect(await getActorByUserId(db, "00000000-0000-0000-0000-000000000000")).toBeNull();
  });
});
