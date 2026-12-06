import { defineConfig } from "drizzle-kit";

// Migrations are generated INTO supabase/migrations with Supabase-style timestamp names,
// so the Supabase CLI applies them: `supabase db reset` locally, `supabase db push` to the cloud.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./supabase/migrations",
  migrations: { prefix: "supabase" },
  schemaFilter: ["public"],
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
  },
  strict: true,
  verbose: true,
});
