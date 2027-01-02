import { expect, test, type Locator, type Page } from "@playwright/test";

/*
 * Request form: the fixed button ("Choisir une date" → "Envoyer"), the preferred time of
 * activities and the flight of airport transfers.
 * The submitting tests run on one project, with their own client address, so they neither use
 * up nor suffer from the public form's rate limit exercised in requests.spec.ts.
 */
test.use({ locale: "fr-FR", extraHTTPHeaders: { "x-forwarded-for": "198.51.100.12" } });

const OCEAN = "/p/k7m2q9xdpa";
const PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "LocagaDemo-2026";

async function openService(page: Page, category: string, name: string) {
  await page.goto(`${OCEAN}/services?category=${category}`);
  await page.getByRole("heading", { name }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}
const openCamelRide = (page: Page) => openService(page, "activity", "Dromadaires au coucher du soleil");

const chooseDate = (page: Page) => page.getByRole("button", { name: "Choisir une date" });
const send = (page: Page) => page.getByRole("button", { name: "Envoyer", exact: true });

/** The browser would POST to the page itself (server action) if the form were submitted. */
function countPosts(page: Page) {
  const posts: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().includes("/services/")) posts.push(r.url());
  });
  return posts;
}

async function expectInsideViewport(page: Page, locator: Locator) {
  const box = (await locator.boundingBox())!;
  const width = await page.evaluate(() => document.documentElement.clientWidth);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width);
}

test.describe("fixed button, 375 px phone", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("a tap before the form scrolls to the date and sends nothing, even a double tap", async ({ page }) => {
    await openCamelRide(page);
    await expect(chooseDate(page)).toHaveAttribute("type", "button");
    await expect(send(page)).toHaveCount(0);
    await expectInsideViewport(page, chooseDate(page));

    // The price and the button share the bar without overlapping.
    const price = (await page.getByTestId("estimate-final").boundingBox())!;
    expect(price.x + price.width).toBeLessThanOrEqual((await chooseDate(page).boundingBox())!.x);

    const posts = countPosts(page);
    const box = (await chooseDate(page).boundingBox())!;
    await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2, { delay: 50 });

    await expect(page.getByLabel("Date", { exact: true })).toBeInViewport();
    await expect(page.getByLabel("Date", { exact: true })).toBeFocused();
    await expect(send(page)).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "Vérifiez les champs" })).toHaveCount(0);
    expect(posts).toEqual([]);

    // Once the form has been seen, the button stays "Envoyer".
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
    await expect(send(page)).toBeVisible();
    await expect(chooseDate(page)).toHaveCount(0);
  });

  test("scrolling to the form is enough to show the real submit", async ({ page }) => {
    await openCamelRide(page);
    await expect(chooseDate(page)).toBeVisible();
    await page.getByLabel("Votre nom").scrollIntoViewIfNeeded();
    await expect(send(page)).toHaveAttribute("type", "submit");
  });

  test("a medical consultation asks for an appointment", async ({ page }) => {
    await openService(page, "dental", "Blanchiment dentaire");
    const choose = page.getByRole("button", { name: "Choisir un rendez-vous" });
    await expectInsideViewport(page, choose);
    await choose.click();
    await expect(page.getByLabel("Type de rendez-vous")).toBeFocused();
    await expect(page.getByRole("button", { name: "Demander", exact: true })).toBeVisible();
  });
});

test("320 px phone: the longest button never covers the price", async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await context.addCookies([{ name: "lp_cur", value: "USD", url: baseURL! }]);
  await openService(page, "dental", "Blanchiment dentaire");
  const choose = page.getByRole("button", { name: "Choisir un rendez-vous" });
  await expectInsideViewport(page, choose);
  const price = (await page.getByTestId("estimate-final").boundingBox())!;
  expect(price.x + price.width).toBeLessThanOrEqual((await choose.boundingBox())!.x);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the fixed link leads to the form, which has its own submit button", async ({ page }) => {
    await openCamelRide(page);
    await page.getByRole("link", { name: "Choisir une date" }).click();
    await expect(page).toHaveURL(/#request-start$/);
    await expect(page.getByLabel("Date", { exact: true })).toBeInViewport();
    await expect(send(page)).toHaveAttribute("type", "submit");
  });
});

test.describe("sent to LOCAGA", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-safari", "submissions and the admin sign-in run on one project");
  });

  test("activity time and transfer flight are required, kept after an error, and reach the admin", async ({ page, browser }) => {
    // Activity: the time is missing first.
    await openCamelRide(page);
    await page.getByLabel("Votre nom").fill("Time Test");
    await page.getByLabel("WhatsApp").fill("+33 6 12 34 56 78");
    await send(page).click();
    await expect(page.locator("#preferredTime-error")).toHaveText("Champ obligatoire.");
    await expect(page.getByLabel("Moment préféré")).toBeInViewport(); // brought back on screen
    await page.getByLabel("Moment préféré").selectOption("evening");
    await send(page).click();
    const activityRef = (await page.getByTestId("request-reference").textContent())!.trim();

    // Transfer: a bad flight number keeps the other choices.
    await openService(page, "transfer", "Transfert aéroport");
    await page.getByLabel("Trajet").selectOption("departure");
    await expect(page.getByLabel("Heure de décollage")).toBeVisible();
    await page.getByLabel("Trajet").selectOption("arrival");
    await page.getByLabel("Heure d'atterrissage").fill("14:30");
    await page.getByLabel("Numéro de vol").fill("430");
    await page.getByLabel("Votre nom").fill("Flight Test");
    await page.getByLabel("WhatsApp").fill("+33 6 12 34 56 78");
    await send(page).click();
    await expect(page.locator("#flightNumber-error")).toContainText("Numéro de vol invalide");
    await expect(page.getByLabel("Trajet")).toHaveValue("arrival");
    await expect(page.getByLabel("Heure d'atterrissage")).toHaveValue("14:30");
    await page.getByLabel("Numéro de vol").fill("at 430");
    await send(page).click();
    const transferRef = (await page.getByTestId("request-reference").textContent())!.trim();

    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "en-GB" });
    const admin = await context.newPage();
    await admin.goto("/login");
    await admin.getByLabel("Email").fill("admin@locaga.demo");
    await admin.getByLabel("Password").fill(PASSWORD);
    await admin.getByRole("button", { name: "Sign in" }).click();
    await expect(admin).toHaveURL(/\/admin$/);

    await admin.goto("/admin/requests?status=new");
    const row = (ref: string) => admin.getByRole("row").filter({ hasText: ref });
    await expect(row(activityRef).getByTestId("request-time")).toHaveText("Evening");
    await expect(row(transferRef).getByTestId("request-time")).toHaveText("Arrival 14:30 · AT430");

    await admin.getByRole("link", { name: transferRef }).click();
    await expect(admin.getByTestId("request-direction")).toHaveText("Arrival");
    await expect(admin.getByTestId("request-flight-number")).toHaveText("AT430");
    await expect(admin.getByText("Landing time")).toBeVisible();
    await expect(admin.getByTestId("request-flight-time")).toHaveText("14:30");

    await admin.goto("/admin/requests?status=new");
    await admin.getByRole("link", { name: activityRef }).click();
    await expect(admin.getByTestId("request-preferred-time")).toHaveText("Evening");
    await context.close();
  });
});
