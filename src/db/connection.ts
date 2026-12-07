/**
 * Connection-string inspection and safe error reporting (pure, unit-tested).
 * Nothing here ever returns or logs a password.
 */

export type ConnectionInfo = {
  host: string;
  port: number;
  user: string;
  database: string;
  isLocal: boolean;
  isSupabasePooler: boolean;
  /** Supabase pooler: 6543 = transaction mode (serverless), 5432 = session mode. */
  poolerMode: "transaction" | "session" | null;
  /** sslmode from the URL, if any. */
  sslmode: string | null;
  /** Likely mistakes in the connection string (safe to print). */
  warnings: string[];
};

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

export function describeDatabaseUrl(raw: string): ConnectionInfo {
  const warnings: string[] = [];
  if (raw.includes("[YOUR-PASSWORD]")) warnings.push("The placeholder [YOUR-PASSWORD] is still in DATABASE_URL — replace it with the database password.");
  // An unencoded '@', '/', '#' or '?' in the password breaks URL parsing.
  const authority = raw.replace(/^[a-z]+:\/\//i, "").split("/")[0] ?? "";
  if ((authority.match(/@/g) ?? []).length > 1) warnings.push("The password seems to contain '@' (or another special character) that must be URL-encoded (e.g. @ → %40).");

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { host: "?", port: 0, user: "?", database: "?", isLocal: false, isSupabasePooler: false, poolerMode: null, sslmode: null, warnings: [...warnings, "DATABASE_URL is not a valid URL."] };
  }
  const host = url.hostname;
  const port = Number(url.port || 5432);
  const user = decodeURIComponent(url.username);
  const isSupabasePooler = host.endsWith(".pooler.supabase.com");
  const poolerMode = isSupabasePooler ? (port === 6543 ? "transaction" : port === 5432 ? "session" : null) : null;

  if (!["postgres:", "postgresql:"].includes(url.protocol)) warnings.push("DATABASE_URL must start with postgresql://");
  if (isSupabasePooler && !/^postgres\.[a-z0-9]{20}$/.test(user)) {
    warnings.push(`Pooler user is "${user}" but the Supabase pooler expects "postgres.<project-ref>" (copy the string from Connect → Transaction pooler).`);
  }
  if (host.startsWith("db.") && host.endsWith(".supabase.co")) {
    warnings.push("This is the DIRECT connection host (IPv6-only on many networks). Use the Transaction pooler string (…pooler.supabase.com:6543) instead.");
  }
  if (!url.password) warnings.push("No password in DATABASE_URL.");

  return {
    host,
    port,
    user,
    database: url.pathname.replace(/^\//, "") || "postgres",
    isLocal: LOCAL_HOSTS.has(host),
    isSupabasePooler,
    poolerMode,
    sslmode: url.searchParams.get("sslmode"),
    warnings,
  };
}

/**
 * TLS policy: encrypt every non-local connection (credentials and guest data travel
 * over the internet). An explicit `sslmode` in the URL is respected as-is.
 * "require" encrypts without CA pinning — acceptable for the MVP; see ARCHITECTURE.md.
 */
export function sslOption(raw: string): "require" | false | undefined {
  const info = describeDatabaseUrl(raw);
  if (info.sslmode) return undefined; // let postgres.js apply the URL's sslmode
  return info.isLocal ? false : "require";
}

/** Replaces every known secret (and any credentials inside URLs) with "***". */
export function redact(text: string, secrets: Array<string | undefined>): string {
  let out = text.replace(/(postgres(?:ql)?:\/\/[^:\s/]+:)[^@\s]+@/gi, "$1***@");
  for (const secret of secrets) {
    if (secret && secret.length >= 4) out = out.split(secret).join("***");
  }
  return out;
}

const HINTS: Record<string, string> = {
  "28P01": "Wrong database password (Supabase → Database → Settings → reset it, then update DATABASE_URL; URL-encode special characters).",
  "28000": "The database refused this user. For the pooler the user must be postgres.<project-ref>.",
  "3D000": "The database name doesn't exist (it should be /postgres).",
  "42P01": "A table is missing: run `npx supabase db push --remote` first.",
  ENOTFOUND: "Host not found: check the host part of DATABASE_URL (and your internet connection).",
  ECONNREFUSED: "Connection refused: wrong port, or the database isn't running.",
  ETIMEDOUT: "Connection timed out: network/firewall issue, or the Supabase project is paused (dashboard → Restore).",
  CONNECT_TIMEOUT: "Connection timed out: network/firewall issue, or the Supabase project is paused (dashboard → Restore).",
};

/**
 * Walks an error's `cause` chain (Drizzle wraps the real PostgreSQL/network error)
 * and returns readable, redacted lines plus a hint for common failures.
 */
export function describeDbError(error: unknown, secrets: Array<string | undefined>): string[] {
  const lines: string[] = [];
  let current: unknown = error;
  let hint: string | undefined;
  for (let depth = 0; current && depth < 5; depth++) {
    const e = current as { name?: string; code?: string; message?: string; detail?: string; hint?: string; severity?: string };
    const parts = [e.name, e.code && `[${e.code}]`, e.message?.split("\n")[0]].filter(Boolean).join(" ");
    lines.push(`${depth === 0 ? "" : "  caused by: "}${parts}`);
    if (e.detail) lines.push(`  detail: ${e.detail}`);
    if (e.hint) lines.push(`  postgres hint: ${e.hint}`);
    if (!hint && e.code && HINTS[e.code]) hint = HINTS[e.code];
    if (!hint && e.message && /tenant or user not found/i.test(e.message)) hint = "Supabase pooler doesn't recognize the user: it must be postgres.<project-ref>, and the region host must match your project.";
    if (!hint && e.message && /ssl|tls|certificate/i.test(e.message)) hint = "TLS/SSL problem: try adding ?sslmode=require to DATABASE_URL.";
    current = (current as { cause?: unknown }).cause;
  }
  if (hint) lines.push(`→ ${hint}`);
  return lines.map((l) => redact(l, secrets));
}
