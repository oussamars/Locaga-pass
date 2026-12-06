import { defineConfig, devices } from "@playwright/test";

// Load .env.local (DATABASE_URL etc.) so E2E tests can check database side effects.
try {
  process.loadEnvFile(".env.local");
} catch {
  // absent in CI: DB-dependent tests skip themselves
}

// E2E_BASE_URL lets the same suite run as a smoke test against the deployed URL:
//   E2E_BASE_URL=https://<app>.vercel.app npm run test:e2e
const externalBaseURL = process.env.E2E_BASE_URL;
const baseURL = externalBaseURL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    // The guest portal is mobile-first: phones are the primary target.
    // Staff auth flows run once (desktop) to stay under Supabase's sign-in rate limit.
    { name: "mobile-safari", use: { ...devices["iPhone 15"] }, testIgnore: /auth\.spec\.ts/ },
    { name: "mobile-chrome", use: { ...devices["Pixel 7"] }, testIgnore: /auth\.spec\.ts/ },
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: externalBaseURL
    ? undefined
    : {
        command: "npm run build && npm run start",
        url: "http://localhost:3000/api/health",
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      },
});
