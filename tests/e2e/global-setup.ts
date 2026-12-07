import { createDb } from "@/db/client";
import { rateLimits } from "@/db/schema";

/**
 * Every E2E run starts with fresh rate-limit counters: all test traffic comes from one
 * IP, so repeated runs would otherwise hit the public endpoints' limits (HTTP 429).
 * Only ever touches a LOCAL database.
 */
export default async function globalSetup() {
  const url = process.env.DATABASE_URL;
  if (!url || process.env.E2E_BASE_URL) return; // never touch a database when testing a deployed URL
  const host = new URL(url).hostname;
  if (host !== "127.0.0.1" && host !== "localhost") return;
  const db = createDb(url, { max: 1 });
  try {
    await db.delete(rateLimits);
  } finally {
    await db.$client.end();
  }
}
