import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/*
 * Automated accessibility gate (axe-core, WCAG 2.1 A/AA rules).
 * Fails on "serious" or "critical" violations. Automated checks catch roughly a third of
 * real issues; TESTING.md lists the manual checks (screen reader, keyboard) that remain.
 * Desktop project only; guest pages are checked at a phone viewport.
 */

const PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "LocagaDemo-2026";

async function expectNoSeriousViolations(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  const report = serious.map((v) => `${v.id} (${v.impact}): ${v.help} → ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);
  expect(report, `${label}\n${report.join("\n")}`).toEqual([]);
}

test.describe("guest pages (phone)", () => {
  test.use({ viewport: { width: 390, height: 844 }, locale: "fr-FR" });
  // Accessibility scans don't check analytics: don't use up the visit endpoint's rate limit.
  test.beforeEach(({ page }) => page.route("**/api/events", (route) => route.fulfill({ status: 204 })));

  for (const [label, path] of [
    ["home", "/p/k7m2q9xdpa"],
    ["guide", "/p/k7m2q9xdpa/guide"],
    ["catalogue", "/p/k7m2q9xdpa/services"],
    ["healthcare catalogue", "/p/k7m2q9xdpa/services?category=dental"],
    ["beauty catalogue", "/p/k7m2q9xdpa/services?category=beauty"],
    ["my requests (empty)", "/p/k7m2q9xdpa/requests"],
    ["404", "/p/zzzzzzzzzz"],
  ] as const) {
    test(`${label} has no serious accessibility violations`, async ({ page }) => {
      await page.goto(path);
      await expectNoSeriousViolations(page, label);
    });
  }

  test("service detail with request form has no serious violations", async ({ page }) => {
    await page.goto("/p/k7m2q9xdpa/services?category=activity");
    await page.getByRole("heading", { name: "Dromadaires au coucher du soleil" }).click();
    await expect(page.getByLabel("Votre nom")).toBeVisible();
    await expectNoSeriousViolations(page, "service detail");
  });

  test("consultation page has no serious violations", async ({ page }) => {
    await page.goto("/p/k7m2q9xdpa/services?category=health");
    await page.getByRole("heading", { name: "Médecin généraliste" }).click();
    await expect(page.getByTestId("consultation-notice")).toBeVisible();
    await expectNoSeriousViolations(page, "consultation page");
  });
});

test.describe("staff pages (desktop)", () => {
  test.describe.configure({ mode: "serial" });
  // Against production the admin password isn't known to the test runner.
  test.skip(Boolean(process.env.E2E_BASE_URL) && !process.env.SEED_DEMO_PASSWORD, "admin password not provided for this environment");

  test("login has no serious violations", async ({ page }) => {
    await page.goto("/login");
    await expectNoSeriousViolations(page, "login");
  });

  test("admin pages have no serious violations", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("admin@locaga.demo");
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/admin$/);

    for (const path of ["/admin", "/admin/requests?status=all", "/admin/properties", "/admin/services", "/admin/analytics", "/admin/properties/new", "/admin/services/new"]) {
      await page.goto(path);
      await expectNoSeriousViolations(page, path);
    }
    await page.goto("/admin/requests?status=all");
    await page.locator("tbody tr a").first().click();
    await expectNoSeriousViolations(page, "request detail");
  });
});
