import { expect, test, type Page } from "@playwright/test";

// Requires the local stack + seed: `npm run db:reset`. Demo password from scripts/seed.ts.
const PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "LocagaDemo-2026";

async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("anonymous visitors are sent from /admin to the login page", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin$/);
  await expect(page.getByRole("heading", { name: "Staff & partner sign in" })).toBeVisible();
});

test("a wrong password shows a generic error and stays on /login", async ({ page }) => {
  await page.goto("/login");
  await signIn(page, "admin@locaga.demo", "wrong-password-123");
  // Next.js also renders an (empty) role="alert" route announcer, so match ours by text.
  await expect(page.getByRole("alert").filter({ hasText: "Incorrect" })).toHaveText("Incorrect email or password.");
  await expect(page).toHaveURL(/\/login/);
});

test("admin signs in, lands on /admin, and signs out", async ({ page }) => {
  await page.goto("/admin");
  await signIn(page, "admin@locaga.demo");
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: /Welcome, Équipe LOCAGA/ })).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login/);
});

test("a partner lands on /partner and cannot open /admin", async ({ page }) => {
  await page.goto("/login");
  await signIn(page, "restaurant@locaga.demo");
  await expect(page).toHaveURL(/\/partner$/);
  await expect(page.getByRole("heading", { name: /Dar Tajine/ })).toBeVisible();

  await page.goto("/admin");
  await expect(page).toHaveURL(/\/partner$/);
});

test("the ?next= parameter can't redirect outside the site", async ({ page }) => {
  await page.goto("/login?next=//evil.example.com");
  await signIn(page, "admin@locaga.demo");
  await expect(page).toHaveURL(/127\.0\.0\.1|localhost/);
  await expect(page).toHaveURL(/\/admin$/);
});
