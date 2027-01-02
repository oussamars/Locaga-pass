import { and, eq, inArray } from "drizzle-orm";
import { expect, test, type Page } from "@playwright/test";
import { createDb } from "@/db/client";
import { properties, serviceRequests, services } from "@/db/schema";
import { newRequestReference } from "@/lib/codes";
import { formatApprox } from "@/lib/currency";

// Seeded data: the camel ride costs 380 MAD with a −10 % discount, so guests pay 342 MAD.
const OCEAN = "/p/k7m2q9xdpa";
const CAMEL = "Dromadaires au coucher du soleil";
const EUR_FR = formatApprox(34_200, "EUR", "fr")!;
const USD_EN = formatApprox(34_200, "USD", "en")!;

test.use({ locale: "fr-FR" });
// Analytics is not under test: don't spend the real limit (120 events / 10 min / IP).
test.beforeEach(({ page }) => page.route("**/api/events", (route) => route.fulfill({ status: 204 })));

const picker = (page: Page) => page.getByRole("combobox", { name: /Devise d'affichage|Display currency/ });
const approx = (page: Page) => page.getByTestId("approx-price");
const overflows = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);

async function choose(page: Page, currency: "MAD" | "EUR" | "USD") {
  await picker(page).selectOption(currency);
  await expect(page.getByTestId("currency-current")).toHaveText(currency);
  await expect.poll(async () => (await page.context().cookies()).find((c) => c.name === "lp_cur")?.value).toBe(currency);
}

async function openCamelRide(page: Page) {
  await page.goto(`${OCEAN}/services?category=activity`);
  await page.getByRole("heading", { name: CAMEL }).click();
  await expect(page.getByRole("heading", { level: 1, name: CAMEL })).toBeVisible();
}

test("prices are in MAD only by default, and with an unknown cookie value", async ({ page, context, baseURL }) => {
  await page.goto(OCEAN);
  await expect(picker(page)).toHaveValue("MAD");
  await expect(page.getByTestId("price").first()).toContainText("MAD");
  await expect(approx(page)).toHaveCount(0);

  await context.addCookies([{ name: "lp_cur", value: "GBP", url: baseURL! }]);
  await page.goto(`${OCEAN}/services`);
  await expect(picker(page)).toHaveValue("MAD");
  await expect(approx(page)).toHaveCount(0);
});

test("euros appear beside MAD and stay chosen across pages and after a language change", async ({ page }) => {
  await page.goto(OCEAN);
  await choose(page, "EUR");
  await expect(approx(page).first()).toBeVisible(); // refreshed in place

  await page.goto(`${OCEAN}/services?category=activity`);
  const card = page.locator("main li").filter({ hasText: CAMEL });
  await expect(card.getByTestId("price")).toHaveText("342\u00a0MAD"); // MAD stays the main price
  await expect(card.getByTestId("approx-price")).toHaveText(EUR_FR); // the discounted price only
  await expect(card.getByText(/^environ \d+ euros$/)).toHaveCount(1); // what screen readers hear

  await openCamelRide(page);
  await expect(page.locator("section[aria-labelledby=about]").getByTestId("approx-price")).toHaveText(EUR_FR);
  await expect(page.getByTestId("currency-note")).toContainText("le prix est en MAD");

  await page.getByRole("button", { name: "en", exact: true }).click();
  await expect(page.getByTestId("currency-note")).toHaveText("Approximate amounts; prices are in MAD.");
  await expect(picker(page)).toHaveValue("EUR");

  await choose(page, "USD");
  await expect(page.locator("section[aria-labelledby=about]").getByTestId("approx-price")).toHaveText(USD_EN);

  await choose(page, "MAD");
  await expect(approx(page)).toHaveCount(0);
  await expect(page.getByTestId("currency-note")).toHaveCount(0);
});

test("the switch is on every inner page", async ({ page }) => {
  for (const path of ["/services", "/guide", "/requests"]) {
    await page.goto(`${OCEAN}${path}`);
    await expect(picker(page), path).toHaveCount(1);
  }
});

test("status page: the estimate is converted, the amount paid is not", async ({ page, context, baseURL }) => {
  test.skip(!process.env.DATABASE_URL || Boolean(process.env.E2E_BASE_URL), "needs the local database");
  // Insert two requests directly (the public form is rate-limited) and remove them afterwards.
  // Seeded ones can't be used: their references contain 0 and 1, which guest links reject.
  const db = createDb(process.env.DATABASE_URL!, { max: 1 });
  const open = { reference: newRequestReference(), estimate: 68_400 };
  const paid = { reference: newRequestReference() };
  try {
    const [ids] = await db
      .select({ organizationId: properties.organizationId, propertyId: properties.id, serviceId: services.id })
      .from(properties)
      .innerJoin(services, and(eq(services.organizationId, properties.organizationId), eq(services.category, "activity"), eq(services.status, "published")))
      .where(eq(properties.publicSlug, OCEAN.slice(3)))
      .limit(1);
    const common = { ...ids!, guestName: "Currency Test", guestPhone: "+447700900123", startDate: "2030-01-10", participants: 2, estimatedAmountMinor: open.estimate };
    await db.insert(serviceRequests).values([
      { ...common, reference: open.reference, status: "new" },
      { ...common, reference: paid.reference, status: "completed", finalAmountMinor: 70_000, completedAt: new Date() },
    ]);

    await context.addCookies([{ name: "lp_cur", value: "EUR", url: baseURL! }]);
    await page.goto(`${OCEAN}/requests/${open.reference}`);
    await expect(page.getByTestId("estimate-amount")).toContainText("MAD");
    const estimateRow = page.locator("dd").filter({ has: page.getByTestId("estimate-amount") });
    await expect(estimateRow.getByTestId("approx-price")).toHaveText(formatApprox(open.estimate, "EUR", "fr")!);

    await page.goto(`${OCEAN}/requests/${paid.reference}`);
    const details = page.locator("section[aria-labelledby=details]");
    await expect(details).toBeVisible();
    await expect(details.getByTestId("approx-price")).toHaveCount(0);
  } finally {
    await db.delete(serviceRequests).where(inArray(serviceRequests.reference, [open.reference, paid.reference]));
    await db.$client.end();
  }
});

for (const language of ["fr", "en"] as const) {
  test(`no horizontal overflow at 375px with euros (${language})`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await openCamelRide(page);
    const serviceUrl = page.url();
    await context.addCookies([
      { name: "lp_cur", value: "EUR", url: baseURL! },
      { name: "NEXT_LOCALE", value: language, url: baseURL! },
    ]);
    for (const path of [OCEAN, `${OCEAN}/services`, serviceUrl]) {
      await page.goto(path);
      await expect(approx(page).first()).toBeAttached();
      await expect(page.getByTestId("currency-current")).toBeVisible(); // the home page streams in
      expect(await overflows(page), path).toBe(false);
      // Currency and language share one line, inside the screen.
      const box = (await page.getByTestId("currency-current").locator("..").boundingBox())!;
      const lang = (await page.getByRole("button", { name: "fr", exact: true }).boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(Math.abs(box.y + box.height / 2 - (lang.y + lang.height / 2))).toBeLessThan(6);
    }
  });
}
