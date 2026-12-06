import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

// Unit + integration tests run in Node (business logic, DB access, route handlers).
// UI flows are covered by Playwright E2E (async Server Components aren't supported by Vitest).
// Integration tests read DATABASE_URL etc. from .env.local and are skipped when it's absent (CI).
export default defineConfig(({ mode }) => ({
  resolve: {
    tsconfigPaths: true,
    alias: { "server-only": fileURLToPath(new URL("./tests/support/server-only.ts", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    env: loadEnv(mode, process.cwd(), ""),
    // Integration suites share one local database; run files sequentially to keep them independent.
    fileParallelism: false,
    testTimeout: 20_000,
  },
}));
