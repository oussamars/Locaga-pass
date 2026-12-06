export type HealthReport = {
  status: "ok";
  service: "locaga-pass";
  version: string;
  time: string;
};

/**
 * Builds the health payload used by deployment smoke tests.
 * Pure so it can be unit-tested without a running server.
 */
export function buildHealthReport(
  env: Record<string, string | undefined>,
  now: Date,
): HealthReport {
  return {
    status: "ok",
    service: "locaga-pass",
    // Vercel injects the commit SHA; locally we report "dev".
    version: env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "dev",
    time: now.toISOString(),
  };
}
