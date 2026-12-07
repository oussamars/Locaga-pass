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
    // Rate-limited flows run on ONE project each (all test traffic shares one IP):
    // - auth.spec (Supabase sign-in limit) → desktop-chrome
    // - requests.spec (public request form, 5 / 10 min) → mobile-safari
    // - catalog.spec, analytics.spec, a11y.spec (admin sign-ins) → desktop-chrome
    { name: "mobile-safari", use: { ...devices["iPhone 15"] }, testIgnore: /(auth|catalog|analytics|a11y)\.spec\.ts/ },
    { name: "mobile-chrome", use: { ...devices["Pixel 7"] }, testIgnore: /(auth|requests|catalog|analytics|a11y)\.spec\.ts/ },
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"] }, testIgnore: /requests\.spec\.ts/ },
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
