import { and, count, eq } from "drizzle-orm";
import { expect, test, type Page } from "@playwright/test";
import { createDb } from "@/db/client";
import { analyticsEvents, properties } from "@/db/schema";

// Requires the local stack + seed (`npm run db:reset`). Slugs are fixed in scripts/seed-data.ts.
const OCEAN = "/p/k7m2q9xdpa";
const DRAFT = "/p/f9r2c6jmub";

/**
 * For tests that don't check analytics: answer the visit beacon in the browser instead of
 * sending it. One run would otherwise exceed the real limit (120 events / 10 min / IP),
 * and runs against production would count as visitors.
 */
const muteAnalytics = (page: Page) => page.route("**/api/events", (route) => route.fulfill({ status: 204 }));

test.describe("guest portal — French phone", () => {
  test.use({ locale: "fr-FR" });

  test("home shows the property, Wi-Fi and catalogue in French", async ({
    page,
  }) => {
    await page.goto(OCEAN);
    // Photo: the property's welcome title; just under it, the computed savings button (top activity discount in the seed: 15 %).
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Bienvenue chez vous à Agadir",
      }),
    ).toBeVisible();
    await expect(
      page.getByText("Appartement Océan (démo) · Marina d'Agadir"),
    ).toBeVisible();
    await page
      .getByRole("link", {
        name: "Jusqu'à −15\u00a0% sur une sélection d'expériences",
      })
      .click();
    await expect(page).toHaveURL(/\/services$/); // the whole catalogue ("Tout"), not one category
    await page.goto(OCEAN);
    await expect(page.getByText("soleil-agadir-2026").first()).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Copier le mot de passe" }),
    ).toBeVisible();
    await expect(
      page.getByText("Dromadaires au coucher du soleil"),
    ).toBeVisible();
    await expect(page.getByText("Dacia Sandero")).toBeVisible();
  });

  for (const width of [375, 390, 430]) {
    test(`home has no horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(OCEAN);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    });
  }

  test("language choice switches to English and persists across pages", async ({
    page,
  }) => {
    await page.goto(OCEAN);
    await page.getByRole("button", { name: "en", exact: true }).first().click();
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Welcome to your home in Agadir",
      }),
    ).toBeVisible();
    await page.goto(`${OCEAN}/guide`);
    await expect(
      page.getByRole("heading", { level: 1, name: "Apartment guide" }),
    ).toBeVisible();
  });

  test("guide lists house rules and a tappable emergency number", async ({
    page,
  }) => {
    await page.goto(`${OCEAN}/guide`);
    await expect(
      page.getByRole("heading", { name: "Règles de la maison" }),
    ).toBeVisible();
    await expect(page.locator('a[href="tel:19"]')).toBeVisible();
  });

  test("catalogue filters by category and never shows draft services", async ({
    page,
  }) => {
    await page.goto(`${OCEAN}/services`);
    await expect(page.getByText("Visite du souk")).toHaveCount(0); // draft service from the seed
    await page
      .getByRole("navigation", { name: "Filtrer par catégorie" })
      .getByRole("link", { name: "Voitures" })
      .click();
    await expect(page).toHaveURL(/category=car_rental/);
    await expect(
      page.getByRole("heading", { name: "Dacia Sandero" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Quad dans les dunes" }),
    ).toHaveCount(0);
  });

  test("cars come first: above experiences on home, first in the catalogue", async ({
    page,
  }) => {
    await page.goto(OCEAN);
    const order = await page
      .locator("main section[aria-labelledby]")
      .evaluateAll((els) =>
        els.map((el) => el.getAttribute("aria-labelledby")),
      );
    expect(order).toEqual([
      "essentials",
      "cars",
      "how",
      "experiences",
      "stay-services",
      "healthcare",
      "beauty",
      "apartment",
    ]);

    await page.goto(`${OCEAN}/services`);
    const chips = page
      .getByRole("navigation", { name: "Filtrer par catégorie" })
      .getByRole("link");
    await expect(chips.nth(1)).toHaveText("Voitures");
    await expect(
      page.locator("main li").first().getByText("Voitures", { exact: true }),
    ).toBeVisible();
    // The rest is mixed: healthcare and beauty show up early, not at the end.
    const titles = await page.locator("main li h2").allTextContents();
    expect(titles).toContain("Médecin généraliste");
    expect(titles).toContain("Cours de surf à Tamraght");
    expect(titles.indexOf("Médecin généraliste")).toBeLessThan(titles.indexOf("Cours de surf à Tamraght"));
  });

  test("tapping anywhere on a car card (photo, not only the button) opens that car's page", async ({ page }) => {
    await page.goto(OCEAN);
    // A seeded car (has a photo): cars left by earlier admin tests have none and may come first.
    const card = page.getByTestId("car-card").filter({ hasText: "Dacia Sandero" });
    const name = (await card.getByRole("heading", { level: 3 }).textContent())!;
    await card.scrollIntoViewIfNeeded();
    const box = (await card.locator("img").first().boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); // the photo
    await expect(page).toHaveURL(/\/services\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  });

  test("Healthcare: home card → group filter → category → consultation page", async ({ page }) => {
    await muteAnalytics(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(OCEAN);
    await expect(page.getByTestId("home-beauty").locator("img")).toHaveAttribute("src", /beauty-cover/);
    await expect(page.getByTestId("home-healthcare").locator("img")).toHaveAttribute("src", /health-beauty-cover/);
    await page.getByTestId("home-healthcare").click();
    await expect(page).toHaveURL(/category=healthcare$/);
    await expect(page.getByRole("heading", { level: 1, name: "Santé", exact: true })).toBeVisible();
    await expect(page.locator("main li")).toHaveCount(6);
    await expect(page.getByRole("heading", { name: "Manucure et pédicure" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Dacia Sandero" })).toHaveCount(0);

    await page.getByTestId("healthcare-filter").getByRole("link", { name: "Esthétique dentaire" }).click();
    await expect(page).toHaveURL(/category=dental$/);
    await expect(page.locator("main li")).toHaveCount(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);

    await page.getByRole("heading", { name: "Blanchiment dentaire" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Blanchiment dentaire" })).toBeVisible();
    await expect(page.getByTestId("consultation-notice")).toContainText("Prix indicatif");
    await expect(page.getByRole("heading", { name: "Demander un rendez-vous" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  });

  test("Beauty: its own home card and services, without medical ones; a normal request", async ({ page }) => {
    await muteAnalytics(page);
    await page.goto(OCEAN);
    await page.getByTestId("home-beauty").click();
    await expect(page).toHaveURL(/category=beauty$/);
    await expect(page.getByRole("heading", { level: 1, name: "Beauté", exact: true })).toBeVisible();
    await expect(page.locator("main li")).toHaveCount(4);
    await expect(page.getByRole("heading", { name: "Rhinoplastie" })).toHaveCount(0);
    await expect(page.getByTestId("healthcare-filter")).toHaveCount(0);
    await page.getByRole("heading", { name: "Manucure et pédicure" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Manucure et pédicure" })).toBeVisible();
    await expect(page.getByTestId("consultation-notice")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Demander ce service" })).toBeVisible();
  });

  test("the doctor's page points to the emergency numbers", async ({ page }) => {
    await muteAnalytics(page);
    await page.goto(`${OCEAN}/services?category=health`);
    await page.getByRole("heading", { name: "Médecin généraliste" }).click();
    await page.getByRole("link", { name: "Numéros utiles dans le guide" }).click();
    await expect(page).toHaveURL(/\/guide$/);
  });

  test("service detail shows the request form", async ({ page }) => {
    await page.goto(OCEAN);
    await page
      .getByRole("link", { name: /Dromadaires au coucher du soleil/ })
      .click();
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Dromadaires au coucher du soleil",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Demander ce service" }),
    ).toBeVisible();
    await expect(page.getByLabel("Votre nom")).toBeVisible();
    // The fixed button leads to the form first, and sends only once the form is on screen.
    await page.getByRole("button", { name: "Choisir une date" }).click();
    await expect(page.getByRole("button", { name: "Envoyer" })).toBeVisible();
  });
});

test.describe("guest portal — access rules", () => {
  test("a draft property returns the same 404 as an unknown link", async ({
    page,
  }) => {
    for (const path of [DRAFT, "/p/zzzzzzzzzz"]) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(404);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        /Page (introuvable|not found)/,
      );
    }
  });

  test("unknown service and request links return a real 404 status (not a soft 404)", async ({
    page,
  }) => {
    // Guards against a loading boundary committing HTTP 200 before notFound() runs.
    for (const path of [
      `${OCEAN}/services/00000000-0000-4000-8000-000000000000`,
      `${OCEAN}/requests/REQ-XXXXXX`,
    ]) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(404);
    }
  });

  test("an English phone gets English automatically", async ({ browser }) => {
    const context = await browser.newContext({ locale: "en-GB" });
    const page = await context.newPage();
    await page.goto(OCEAN);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Welcome to your home in Agadir",
      }),
    ).toBeVisible();
    await context.close();
  });

  test("opening the home page records one page_view for this browser's anonymous session", async ({
    page,
    context,
  }) => {
    test.skip(
      !process.env.DATABASE_URL || Boolean(process.env.E2E_BASE_URL),
      "needs the local database (skipped against production)",
    );
    // Other tests visit the same page in parallel, so count only this browser's session.
    const beacon = page.waitForResponse(
      (r) => r.url().endsWith("/api/events") && r.request().method() === "POST",
    );
    await page.goto(OCEAN);
    expect((await beacon).status()).toBe(204);

    const sid = (await context.cookies()).find((c) => c.name === "lp_sid");
    expect(sid?.httpOnly).toBe(true); // not readable by page scripts
    expect(sid?.value).toMatch(/^[0-9a-f-]{36}$/); // random id, no personal data

    const db = createDb(process.env.DATABASE_URL!, { max: 1 });
    try {
      const [row] = await db
        .select({ n: count() })
        .from(analyticsEvents)
        .innerJoin(properties, eq(properties.id, analyticsEvents.propertyId))
        .where(
          and(
            eq(analyticsEvents.anonSessionId, sid!.value),
            eq(analyticsEvents.type, "page_view"),
            eq(properties.publicSlug, OCEAN.slice(3)),
          ),
        );
      expect(row?.n).toBe(1);
    } finally {
      await db.$client.end();
    }
  });
});

test.describe("analytics endpoint input validation", () => {
  test("rejects malformed, unknown and draft targets", async ({ request }) => {
    expect(
      (await request.post("/api/events", { data: { type: "hack" } })).status(),
    ).toBe(400);
    expect(
      (
        await request.post("/api/events", {
          data: { type: "page_view", slug: "zzzzzzzzzz" },
        })
      ).status(),
    ).toBe(404);
    expect(
      (
        await request.post("/api/events", {
          data: { type: "page_view", slug: DRAFT.slice(3) },
        })
      ).status(),
    ).toBe(404);
    expect(
      (
        await request.post("/api/events", {
          data: {
            type: "service_view",
            slug: OCEAN.slice(3),
            serviceId: "00000000-0000-4000-8000-000000000000",
          },
        })
      ).status(),
    ).toBe(404);
  });
});
