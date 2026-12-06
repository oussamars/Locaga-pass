import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/db/client";
import { properties, services } from "@/db/schema";
import { newPublicSlug } from "@/lib/codes";
import { getPublishedPropertyBySlug, getPublishedService, listPublishedServices } from "@/server/guest";
import { consumeRateLimit, hashClientKey } from "@/server/rate-limit";
import { createTenant, deleteTenant, hasDatabase, testDb, type Tenant } from "./fixtures";

const t = (fr: string) => ({ fr, en: fr });
const svc = (organizationId: string, name: string, extra: Partial<typeof services.$inferInsert> = {}) => ({
  organizationId,
  category: "activity" as const,
  title: t(name),
  summary: t(name),
  description: t(name),
  priceFromMinor: 10_000,
  priceUnit: "per_person" as const,
  status: "published" as const,
  ...extra,
});

describe.skipIf(!hasDatabase)("guest data access (published-only, org-scoped)", () => {
  let db: Database;
  let a: Tenant;
  let b: Tenant;
  let draftSlug: string;
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    db = testDb();
    [a, b] = await Promise.all([createTenant(db), createTenant(db)]);
    draftSlug = newPublicSlug();
    await db.insert(properties).values({ ...a.property, id: undefined, publicSlug: draftSlug, status: "draft", createdAt: undefined, updatedAt: undefined });
    const rows = await db
      .insert(services)
      .values([
        svc(a.org.id, "A published", { sortOrder: 2 }),
        svc(a.org.id, "A featured", { sortOrder: 5, featured: true }),
        svc(a.org.id, "A draft", { status: "draft" }),
        svc(b.org.id, "B published"),
      ])
      .returning({ id: services.id, title: services.title });
    for (const r of rows) ids[r.title.fr] = r.id;
  });

  afterAll(async () => {
    await Promise.all([deleteTenant(db, a.org.id), deleteTenant(db, b.org.id)]);
    await db.$client.end();
  });

  it("finds a published property by its slug, with guest-safe fields only", async () => {
    const p = await getPublishedPropertyBySlug(db, a.property.publicSlug);
    expect(p?.id).toBe(a.property.id);
    expect(p).not.toHaveProperty("status");
    expect(p).not.toHaveProperty("createdAt");
  });

  it.each([
    ["a draft property", () => draftSlug],
    ["an unknown slug", () => "zzzzzzzzzz"],
    ["path traversal junk", () => "../admin"],
    ["SQL-looking input", () => "a' OR '1'='1"],
    ["an uppercase variant", () => "K7M2Q9XDPA"],
  ])("returns null for %s", async (_label, slug) => {
    expect(await getPublishedPropertyBySlug(db, slug())).toBeNull();
  });

  it("lists only published services of the same organization, featured first", async () => {
    const list = await listPublishedServices(db, a.org.id);
    expect(list.map((s) => s.title.fr)).toEqual(["A featured", "A published"]);
  });

  it("hides drafts and other organizations' services on the detail lookup", async () => {
    expect((await getPublishedService(db, a.org.id, ids["A published"]!))?.title.fr).toBe("A published");
    expect(await getPublishedService(db, a.org.id, ids["A draft"]!)).toBeNull();
    expect(await getPublishedService(db, a.org.id, ids["B published"]!)).toBeNull();
    expect(await getPublishedService(db, a.org.id, "not-a-uuid")).toBeNull();
  });
});

describe.skipIf(!hasDatabase)("rate limiter (Postgres fixed window)", () => {
  let db: Database;
  beforeAll(() => {
    db = testDb();
  });
  afterAll(async () => {
    await db.$client.end();
  });

  it("allows up to the limit, then refuses until the next window", async () => {
    const key = `test:${randomUUID()}`;
    const now = new Date("2026-12-07T10:00:05Z");
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await consumeRateLimit(db, { key, limit: 3, windowSeconds: 60, now }));
    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false]);
    expect(results[3]?.retryAfterSeconds).toBe(55);

    const nextWindow = await consumeRateLimit(db, { key, limit: 3, windowSeconds: 60, now: new Date("2026-12-07T10:01:01Z") });
    expect(nextWindow).toMatchObject({ allowed: true, count: 1 });
  });

  it("counts concurrent hits exactly (atomic upsert)", async () => {
    const key = `test:${randomUUID()}`;
    const now = new Date();
    const results = await Promise.all(Array.from({ length: 20 }, () => consumeRateLimit(db, { key, limit: 5, windowSeconds: 600, now })));
    expect(results.filter((r) => r.allowed)).toHaveLength(5);
    expect(Math.max(...results.map((r) => r.count))).toBe(20);
  });

  it("hashes client IPs with a salt (no raw IP stored)", () => {
    const h = hashClientKey("203.0.113.7", "salt-1");
    expect(h).toMatch(/^[0-9a-f]{32}$/);
    expect(h).not.toContain("203");
    expect(hashClientKey("203.0.113.7", "salt-2")).not.toBe(h);
  });
});
