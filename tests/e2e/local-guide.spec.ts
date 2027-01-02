import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/*
 * Local guide: an admin adds and publishes a place → guests see it with its map link.
 * Desktop project only (staff sign-ins are rate-limited by Supabase); the guest side is
 * checked in a phone-sized context. Places created here are deleted at the end.
 */
test.skip(({ isMobile }) => isMobile, "runs once, on desktop-chrome");

const PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "LocagaDemo-2026";
const SLUG = "k7m2q9xdpa";
const MAP_URL = "https://www.google.com/maps/search/?api=1&query=plage+Agadir";
const stamp = Date.now().toString(36);

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("admin@locaga.demo");
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

async function expectNoSeriousViolations(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`), label).toEqual([]);
}

test("admin publishes a place; guests see it with its map link, drafts stay hidden", async ({ page, browser }) => {
  test.slow(); // full admin + guest journey, with four accessibility scans
  const published = `E2E Plage ${stamp}`;
  const draft = `E2E Brouillon ${stamp}`;

  await signIn(page);
  await page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Local guide" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Local guide" })).toBeVisible();
  await page.getByRole("link", { name: "New place" }).click();

  // A look-alike host is refused and the admin's edits are kept.
  await page.getByLabel("Category").selectOption("beach");
  await page.getByLabel("Place name").fill(published);
  await page.getByLabel("Area").fill("Front de mer");
  await page.getByLabel("Short text (FR)").fill("Texte en français.");
  await page.getByLabel("Short text (EN)").fill("Text in English.");
  await page.getByLabel("Map link").fill("https://google.com.evil.com/maps");
  await page.getByRole("button", { name: "Create place" }).click();
  await expect(page.getByText("Use an https link from Google Maps, Apple Maps or OpenStreetMap.")).toBeVisible();
  await expect(page.getByLabel("Place name")).toHaveValue(published);
  await expectNoSeriousViolations(page, "admin form with an error");

  // Created as a draft, then published from the edit page.
  await page.getByLabel("Map link").fill(MAP_URL);
  await page.getByRole("button", { name: "Create place" }).click();
  await expect(page).toHaveURL(/\/admin\/local-guide\/[0-9a-f-]{36}\?created=1$/);
  await page.getByLabel("Status").selectOption("published");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();

  await page.goto("/admin/local-guide/new");
  await page.getByLabel("Place name").fill(draft);
  await page.getByLabel("Short text (FR)").fill("Pas encore visible.");
  await page.getByLabel("Map link").fill(MAP_URL);
  await page.getByRole("button", { name: "Create place" }).click();
  await expect(page).toHaveURL(/\?created=1$/);

  await page.goto("/admin/local-guide");
  await expect(page.getByRole("row", { name: new RegExp(published) })).toContainText("Published");
  await expect(page.getByRole("row", { name: new RegExp(draft) })).toContainText("Draft");
  await expectNoSeriousViolations(page, "admin list");

  const guest = await browser.newContext({ locale: "fr-FR", viewport: { width: 375, height: 812 } });
  const g = await guest.newPage();
  await g.route("**/api/events", (route) => route.fulfill({ status: 204 }));
  await g.goto(`/p/${SLUG}/guide`);
  await expect(g.getByTestId("guide-local-places").locator("img")).toBeVisible();
  await expectNoSeriousViolations(g, "guide page with the entry card");
  await g.getByRole("link", { name: /Nos bonnes adresses/ }).click();
  await expect(g).toHaveURL(new RegExp(`/p/${SLUG}/local$`));
  await expect(g.getByRole("heading", { level: 1, name: "Nos bonnes adresses" })).toBeVisible();

  const withPhoto = g.getByRole("listitem").filter({ hasText: "Plage d'Agadir" });
  await expect(withPhoto.locator("img")).toBeVisible();

  const card = g.getByRole("listitem").filter({ hasText: published });
  await expect(card.locator("img")).toHaveCount(0); // no photo: no empty frame
  await expect(card.getByRole("heading", { level: 3, name: published })).toBeVisible();
  await expect(card).toContainText("Front de mer");
  await expect(card).toContainText("Texte en français.");
  const link = card.getByRole("link", { name: new RegExp(`Ouvrir dans la carte.*${published}`) });
  await expect(link).toHaveAttribute("href", MAP_URL);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(g.getByText(draft)).toHaveCount(0);
  expect(await g.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expectNoSeriousViolations(g, "guest local guide");
  await guest.close();

  // Deleting takes two steps; "Keep it" changes nothing.
  for (const name of [published, draft]) {
    await page.goto("/admin/local-guide");
    await page.getByRole("link", { name }).click();
    await page.getByRole("button", { name: "Delete place…" }).click();
    await page.getByRole("button", { name: "Keep it" }).click();
    await page.getByRole("button", { name: "Delete place…" }).click();
    await page.getByRole("button", { name: "Yes, delete" }).click();
    await expect(page.getByText("Place deleted.")).toBeVisible();
    await expect(page.getByRole("link", { name })).toHaveCount(0);
  }
});

test("English guests get English texts", async ({ browser }) => {
  const guest = await browser.newContext({ locale: "en-GB", viewport: { width: 375, height: 812 } });
  const g = await guest.newPage();
  await g.goto(`/p/${SLUG}/local`);
  await expect(g.getByRole("heading", { level: 1, name: "Our favourite places" })).toBeVisible();
  await expect(g.getByRole("link", { name: /^Open in maps/ }).first()).toBeVisible();
  await guest.close();
});

test("unknown properties have no local guide, and the admin pages need a sign-in", async ({ page }) => {
  expect((await page.request.get("/p/zzzzzzzzzz/local")).status()).toBe(404);
  await page.goto("/admin/local-guide");
  await expect(page).toHaveURL(/\/login/);
});
