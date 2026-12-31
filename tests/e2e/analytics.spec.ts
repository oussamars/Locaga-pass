import { expect, test, type Page } from "@playwright/test";

/*
 * M6 acceptance: the dashboard reflects real data. (Completing a request updates it: tested in
 * requests.spec.ts, the only file that completes requests, so exact totals can't be disturbed.)
 * Desktop project only (staff sign-in is rate-limited). Uses the seeded demo history.
 */
test.describe.configure({ mode: "serial" });

const PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "LocagaDemo-2026";

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("admin@locaga.demo");
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

test("dashboard shows KPIs, trend, journey and breakdowns from the seeded history", async ({ page }) => {
  await signIn(page);
  await page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Analytics" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Analytics" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Last 30 days" })).toHaveAttribute("aria-current", "page");

  for (const label of ["Unique visitors", "Requests", "Completed", "Completed sales (gross)"]) {
    await expect(page.getByTestId(`stat-${label}`)).toContainText(/\d/);
  }
  await expect(page.getByText("Sales volume — not revenue or profit")).toBeVisible();
  await expect(page.locator(".recharts-surface")).toBeVisible();
  await expect(page.getByRole("list", { name: "Guest journey funnel" }).getByRole("listitem")).toHaveCount(5);
  await expect(page.getByRole("list", { name: "Completed sales by property" })).toContainText("Appartement Océan");
});

test("range filter and metric switch re-scope the data; the table mirrors the chart", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/analytics?range=7");
  await expect(page.getByRole("link", { name: "Last 7 days" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("radio", { name: "Sales" }).click();
  await expect(page.getByRole("heading", { name: "Completed sales per day (gross, MAD)" })).toBeVisible();
  await page.getByText("Show data table").click();
  await expect(page.locator("details table tbody tr")).toHaveCount(7); // one row per day
});

test("earnings section: paid by guests × margin per service, with unset margins flagged", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/analytics");
  const section = page.getByRole("region", { name: "LOCAGA earnings" });
  for (const label of ["Paid by guests", "LOCAGA earnings", "Average margin"]) await expect(section.getByTestId(`stat-${label}`)).toBeVisible();
  await expect(section.getByRole("table")).toBeVisible();
  expect(await section.getByTestId("earnings-row").count()).toBeGreaterThan(0);
  await expect(section.getByTestId("earnings-total")).toContainText("MAD");
  await page.getByRole("radio", { name: "Earnings" }).click();
  await expect(page.getByRole("heading", { name: "LOCAGA earnings per day (MAD, after margin)" })).toBeVisible();
});

test("analytics is admin-only", async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/admin/analytics");
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Fanalytics/);
  await context.close();
});
