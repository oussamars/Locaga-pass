import { describe, expect, it } from "vitest";
import { buildHealthReport } from "@/lib/health";
import { GET } from "@/app/api/health/route";

describe("buildHealthReport", () => {
  const now = new Date("2026-12-07T10:00:00.000Z");

  it("reports ok with a short commit SHA on Vercel", () => {
    const report = buildHealthReport(
      { VERCEL_GIT_COMMIT_SHA: "abcdef1234567890" },
      now,
    );
    expect(report).toEqual({
      status: "ok",
      service: "locaga-pass",
      version: "abcdef1",
      time: "2026-12-07T10:00:00.000Z",
    });
  });

  it("reports 'dev' when no commit SHA is available", () => {
    expect(buildHealthReport({}, now).version).toBe("dev");
  });
});

describe("GET /api/health", () => {
  it("returns 200 JSON and is never cached", async () => {
    const res = GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = (await res.json()) as { status: string };
    expect(body.status).toBe("ok");
  });
});
