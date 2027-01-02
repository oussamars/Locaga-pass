import { and, eq } from "drizzle-orm";
import { expect, test, type Page } from "@playwright/test";
import { createDb } from "@/db/client";
import { properties, requestStatusEvents, serviceRequests, services } from "@/db/schema";
import { newRequestReference } from "@/lib/codes";

// Requires the local stack + seed (`npm run db:reset`). Nothing here submits the request form:
// this file runs on three projects and would use up the form's rate limit (see requests.spec.ts).
const SLUG = "k7m2q9xdpa";
const OCEAN = `/p/${SLUG}`;

test.use({ locale: "fr-FR" });
// Don't send visit beacons: they count towards the real limit (see guest.spec.ts).
test.beforeEach(({ page }) => page.route("**/api/events", (route) => route.fulfill({ status: 204 })));

const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);

/** The related block: 3 services, not the current one; a card opens its page. */
async function checkRelated(page: Page, currentTitle: string) {
  const block = page.getByTestId("related-services");
  await expect(block.getByRole("heading", { level: 2, name: "Vous aimerez aussi" })).toBeVisible();
  const cards = block.getByTestId("related-service");
  await expect(cards).toHaveCount(3);
  const titles = await cards.getByRole("heading", { level: 3 }).allTextContents();
  expect(new Set(titles).size).toBe(3);
  expect(titles).not.toContain(currentTitle);
  await noOverflow(page); // the rail scrolls, not the page
  for (const box of await cards.getByRole("link").evaluateAll((links) => links.map((a) => a.getBoundingClientRect().height))) expect(box).toBeGreaterThanOrEqual(44);
  await cards.first().getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1, name: titles[0]!, exact: true })).toBeVisible();
}

test("a service page suggests other services", async ({ page }) => {
  await page.goto(`${OCEAN}/services?category=activity`);
  await page.getByRole("heading", { name: "Cours de surf à Tamraght" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Cours de surf à Tamraght" })).toBeVisible();
  await checkRelated(page, "Cours de surf à Tamraght");
});

test("a medical page never suggests another medical service", async ({ page }) => {
  await page.goto(`${OCEAN}/services?category=healthcare`);
  const medical = await page.locator("main li h2").allTextContents();
  expect(medical.length).toBeGreaterThan(0);
  await page.getByRole("heading", { name: "Blanchiment dentaire" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Blanchiment dentaire" })).toBeVisible();
  const headings = page.getByTestId("related-service").getByRole("heading", { level: 3 });
  await expect(headings).toHaveCount(3);
  const titles = await headings.allTextContents();
  expect(titles.filter((t) => medical.includes(t))).toEqual([]);
});

test("the request status page suggests other services", async ({ page }) => {
  test.skip(!process.env.DATABASE_URL || Boolean(process.env.E2E_BASE_URL), "needs the local database (skipped against production)");
  const db = createDb(process.env.DATABASE_URL!, { max: 1 });
  const reference = newRequestReference();
  try {
    // A request written straight to the database: already confirmed, so it stays out of the
    // "new" inbox that requests.spec.ts works on. Removed at the end.
    const [target] = await db
      .select({ organizationId: properties.organizationId, propertyId: properties.id, serviceId: services.id, title: services.title })
      .from(properties)
      .innerJoin(services, and(eq(services.organizationId, properties.organizationId), eq(services.image, "/demo/activity-surf.jpg")))
      .where(eq(properties.publicSlug, SLUG))
      .limit(1);
    const { title, ...ids } = target!;
    const [request] = await db
      .insert(serviceRequests)
      .values({ ...ids, reference, status: "confirmed", confirmedAt: new Date(), guestName: "Related Test", guestPhone: "+447700900123", locale: "fr", startDate: "2030-01-10", participants: 2 })
      .returning({ id: serviceRequests.id });
    await db.insert(requestStatusEvents).values({ requestId: request!.id, fromStatus: null, toStatus: "new" });

    await page.goto(`${OCEAN}/requests/${reference}`);
    await expect(page.getByTestId("request-reference")).toHaveText(reference);
    await checkRelated(page, title.fr);
  } finally {
    await db.delete(serviceRequests).where(eq(serviceRequests.reference, reference));
    await db.$client.end();
  }
});
