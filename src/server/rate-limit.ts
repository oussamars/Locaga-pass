import "server-only";
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { rateLimits } from "@/db/schema";

/**
 * Fixed-window rate limiter stored in Postgres (ADR-006): serverless instances don't
 * share memory, so counters live in the `rate_limits` table. One atomic UPSERT per call.
 */
export async function consumeRateLimit(
  db: Database,
  { key, limit, windowSeconds, now = new Date() }: { key: string; limit: number; windowSeconds: number; now?: Date },
): Promise<{ allowed: boolean; count: number; retryAfterSeconds: number }> {
  const windowMs = windowSeconds * 1000;
  const windowStart = new Date(Math.floor(now.getTime() / windowMs) * windowMs);
  const [row] = await db
    .insert(rateLimits)
    .values({ key, windowStart, count: 1 })
    .onConflictDoUpdate({
      target: [rateLimits.key, rateLimits.windowStart],
      set: { count: sql`${rateLimits.count} + 1` },
    })
    .returning({ count: rateLimits.count });
  const count = row?.count ?? 1;
  // Hygiene: ~1 call in 50 deletes windows older than a day, so the table stays small
  // without a cron job. Best effort — never blocks or fails the request.
  if (Math.random() < 0.02) {
    await db
      .delete(rateLimits)
      .where(sql`${rateLimits.windowStart} < ${new Date(now.getTime() - 86_400_000)}`)
      .catch(() => {});
  }
  const retryAfterSeconds = Math.ceil((windowStart.getTime() + windowMs - now.getTime()) / 1000);
  return { allowed: count <= limit, count, retryAfterSeconds };
}

/** IPs are personal data: store only a salted hash, never the raw address. */
export function hashClientKey(ip: string, salt: string): string {
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

/** Client IP as seen by Vercel / proxies (first X-Forwarded-For hop). */
export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
}
