import { describe, expect, it } from "vitest";
import { describeDatabaseUrl, describeDbError, redact, sslOption } from "@/db/connection";

const REF = "abcdefghijklmnopqrst";
const POOLER = `postgresql://postgres.${REF}:S3cret-pass@aws-0-eu-west-1.pooler.supabase.com:6543/postgres`;

describe("describeDatabaseUrl", () => {
  it("recognizes a correct transaction-pooler string, without exposing the password", () => {
    const info = describeDatabaseUrl(POOLER);
    expect(info).toMatchObject({ host: "aws-0-eu-west-1.pooler.supabase.com", port: 6543, user: `postgres.${REF}`, isLocal: false, isSupabasePooler: true, poolerMode: "transaction", warnings: [] });
    expect(JSON.stringify(info)).not.toContain("S3cret-pass");
  });

  it("recognizes the local stack", () => {
    expect(describeDatabaseUrl("postgresql://postgres:postgres@127.0.0.1:54322/postgres")).toMatchObject({ isLocal: true, warnings: [] });
  });

  it.each([
    [`postgresql://postgres.${REF}:[YOUR-PASSWORD]@aws-0-eu-west-1.pooler.supabase.com:6543/postgres`, /\[YOUR-PASSWORD\]/],
    [`postgresql://postgres:pass@aws-0-eu-west-1.pooler.supabase.com:6543/postgres`, /postgres\.<project-ref>/],
    [`postgresql://postgres.${REF}:p@ss@aws-0-eu-west-1.pooler.supabase.com:6543/postgres`, /URL-encoded/],
    [`postgresql://postgres:pass@db.${REF}.supabase.co:5432/postgres`, /DIRECT connection/],
    ["not a url", /not a valid URL/],
  ])("warns about %s", (url, message) => {
    expect(describeDatabaseUrl(url).warnings.join(" ")).toMatch(message);
  });
});

describe("sslOption", () => {
  it("requires TLS for remote databases, not for the local stack", () => {
    expect(sslOption(POOLER)).toBe("require");
    expect(sslOption("postgresql://postgres:postgres@127.0.0.1:54322/postgres")).toBe(false);
  });
  it("respects an explicit sslmode in the URL", () => {
    expect(sslOption(`${POOLER}?sslmode=verify-full`)).toBeUndefined();
  });
});

describe("redact / describeDbError", () => {
  it("masks credentials in URLs and known secrets", () => {
    expect(redact(`could not connect to ${POOLER}`, [])).not.toContain("S3cret-pass");
    expect(redact("key sb_secret_ABCDEF in message", ["sb_secret_ABCDEF"])).toBe("key *** in message");
  });

  it("unwraps Drizzle's 'Failed query' to the PostgreSQL cause and adds a hint", () => {
    const pg = Object.assign(new Error('password authentication failed for user "postgres.x"'), { name: "PostgresError", code: "28P01" });
    const drizzle = Object.assign(new Error('Failed query: delete from "organizations" where "organizations"."slug" = $1\nparams: locaga'), { cause: pg });
    const lines = describeDbError(drizzle, []);
    expect(lines[0]).toBe('Error Failed query: delete from "organizations" where "organizations"."slug" = $1');
    expect(lines[1]).toContain("caused by: PostgresError [28P01] password authentication failed");
    expect(lines.at(-1)).toMatch(/Wrong database password/);
  });

  it("explains Supabase's 'Tenant or user not found'", () => {
    const lines = describeDbError(Object.assign(new Error("Failed query"), { cause: new Error("Tenant or user not found") }), []);
    expect(lines.at(-1)).toMatch(/postgres\.<project-ref>/);
  });

  it("never prints a secret that appears in an error message", () => {
    const lines = describeDbError(new Error("auth failed with LocagaDemo-Prod-2026"), ["LocagaDemo-Prod-2026"]);
    expect(lines.join("\n")).not.toContain("LocagaDemo-Prod-2026");
  });
});
