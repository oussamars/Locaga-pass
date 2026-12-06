import { defineConfig } from "vitest/config";

// Unit + integration tests run in Node (business logic, DB access, route handlers).
// UI flows are covered by Playwright E2E (async Server Components aren't supported by Vitest).
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
  },
});
