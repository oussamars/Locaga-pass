import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { sslOption } from "./connection";
import * as schema from "./schema";

/**
 * Server-side Postgres connection (Drizzle + postgres.js).
 *
 * - `prepare: false` is required by Supabase's transaction pooler (port 6543), which
 *   Vercel uses in production; it is harmless locally.
 * - TLS is required for every non-local database (see sslOption in ./connection.ts);
 *   an explicit `sslmode` in the URL takes precedence.
 * - The client is cached on globalThis so Next.js dev hot-reload doesn't open a new
 *   connection pool on every file change.
 * - Never import this from client code; only src/server/* modules and scripts use it.
 */
export type Database = ReturnType<typeof createDb>;

export function createDb(url: string, { max = 5 }: { max?: number } = {}) {
  const ssl = sslOption(url);
  const sql = postgres(url, { prepare: false, max, connect_timeout: 15, ...(ssl === undefined ? {} : { ssl }) });
  return drizzle(sql, { schema });
}

const globalForDb = globalThis as unknown as { __locagaDb?: Database };

export function getDb(): Database {
  if (!globalForDb.__locagaDb) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set. See .env.example.");
    globalForDb.__locagaDb = createDb(url);
  }
  return globalForDb.__locagaDb;
}

export { schema };
