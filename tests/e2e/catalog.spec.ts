import { expect, test, type Page } from "@playwright/test";

/*
 * Workflow 1: admin creates a property → QR/guest URL → publish → guest page is live.
 * Plus catalogue management and the admin-only endpoints (upload, QR PNG, print card).
 * Desktop project only (staff sign-ins are rate-limited by Supabase).
 */
test.describe.configure({ mode: "serial" });

const PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "LocagaDemo-2026";
const stamp = Date.now().toString(36);

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("admin@locaga.demo");
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

let propertyId = "";
let guestPath = "";

test("anonymous users can't reach admin-only endpoints", async ({ request, page }) => {
  expect((await request.post("/api/admin/media", { multipart: { file: { name: "a.jpg", mimeType: "image/jpeg", buffer: Buffer.from([0xff, 0xd8, 0xff]) } } })).status()).toBe(401);
  const png = await request.get("/admin/properties/00000000-0000-4000-8000-000000000000/qr.png", { maxRedirects: 0 });
  expect([307, 401]).toContain(png.status()); // proxy redirect or handler 401 — never the image
  await page.goto("/print/properties/00000000-0000-4000-8000-000000000000/card");
  await expect(page).toHaveURL(/\/login/);
});

test("admin creates a draft property: QR exists but the guest page is not live yet", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/properties/new");
  await page.getByLabel("Property name").fill(`E2E Riad ${stamp}`);
  await page.getByLabel("Area").fill("Talborjt");
  await page.getByLabel("Wi-Fi network").fill("E2E-WiFi");
  await page.getByLabel("Wi-Fi password").fill("e2e-pass-123");
  await page.getByLabel("House rules (FR)").fill("Pas de fête\nNon-fumeur");
  await page.getByRole("button", { name: "Create property" }).click();

  await expect(page).toHaveURL(/\/admin\/properties\/[0-9a-f-]{36}\?created=1$/);
  propertyId = page.url().match(/properties\/([0-9a-f-]{36})/)![1]!;
  const guestUrl = (await page.getByTestId("guest-url").textContent())!.trim();
  expect(guestUrl).toMatch(/\/p\/[2-9a-hjkmnp-z]{10}$/);
  guestPath = new URL(guestUrl).pathname;
  await expect(page.getByRole("img", { name: /QR code for/ })).toBeVisible();

  expect((await page.request.get(guestPath)).status()).toBe(404); // draft → hidden from guests
});

test("validation errors keep the admin's edits", async ({ page }) => {
  await signIn(page);
  await page.goto(`/admin/properties/${propertyId}`);
  await page.getByLabel("Area").fill("Talborjt centre");
  await page.getByLabel("Check-in from").fill("");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Use HH:MM (24h), e.g. 15:00.")).toBeVisible();
  await expect(page.getByLabel("Area")).toHaveValue("Talborjt centre"); // not wiped
});

test("publishing makes the guest page live with the entered content", async ({ page, browser }) => {
  await signIn(page);
  await page.goto(`/admin/properties/${propertyId}`);
  await page.getByLabel("Status").selectOption("published");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();

  const guest = await browser.newContext({ locale: "fr-FR" });
  const g = await guest.newPage();
  await g.goto(guestPath);
  await expect(g.getByText(`E2E Riad ${stamp}`).first()).toBeVisible();
  await expect(g.getByText("e2e-pass-123").first()).toBeVisible();
  await guest.close();
});

test("QR PNG download and printable welcome card work for the admin", async ({ page }) => {
  await signIn(page);
  const png = await page.request.get(`/admin/properties/${propertyId}/qr.png`);
  expect(png.status()).toBe(200);
  expect(png.headers()["content-type"]).toBe("image/png");
  expect(png.headers()["content-disposition"]).toContain(`qr-e2e-riad-${stamp}.png`);

  await page.goto(`/print/properties/${propertyId}/card`);
  const card = page.getByTestId("welcome-card");
  await expect(card).toContainText("Bienvenue · Welcome");
  await expect(card).toContainText("E2E-WiFi");
  await expect(card.locator("svg")).toHaveCount(3); // logo + page QR + Wi-Fi QR
});

test("the welcome card prints the whole Wi-Fi name and password, even at the longest length allowed", async ({ page }) => {
  await signIn(page);
  for (const [ssid, password] of [["LOCAGA-Ocean-5G", "soleil-agadir-2026"], ["W".repeat(64), "M".repeat(64)]] as const) {
    await page.goto(`/admin/properties/${propertyId}`);
    await page.getByLabel("Wi-Fi network").fill(ssid);
    await page.getByLabel("Wi-Fi password").fill(password);
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();

    await page.goto(`/print/properties/${propertyId}/card`);
    await page.emulateMedia({ media: "print" });
    await expect(page.getByTestId("card-wifi-ssid")).toHaveText(ssid);
    await expect(page.getByTestId("card-wifi-password")).toHaveText(password);
    for (const id of ["card-wifi-ssid", "card-wifi-password"]) {
      expect(await page.getByTestId(id).evaluate((el) => el.scrollWidth <= el.clientWidth), `${id} is cut off`).toBe(true);
    }
    // The card has a fixed A6 size and hides overflow, so nothing may be pushed past its edges.
    const overflow = await page.getByTestId("welcome-card").evaluate((el) => {
      const card = el.getBoundingClientRect();
      const footer = el.querySelector("footer")!.getBoundingClientRect();
      return { x: el.scrollWidth - el.clientWidth, y: el.scrollHeight - el.clientHeight, footerInside: footer.bottom <= card.bottom + 0.5 };
    });
    expect(overflow).toEqual({ x: 0, y: 0, footerInside: true });
    await page.getByTestId("welcome-card").screenshot({ path: test.info().outputPath(`card-${password.length}.png`) });
    await page.emulateMedia({ media: null });
  }
});

test("upload rejects files that aren't real images", async ({ page }) => {
  await signIn(page);
  const svg = await page.request.post("/api/admin/media", {
    multipart: { file: { name: "photo.jpg", mimeType: "image/jpeg", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>') } },
  });
  expect(svg.status()).toBe(415);
});

test("a published service appears in the guest catalogue; a draft one doesn't", async ({ page, browser }) => {
  await signIn(page);
  for (const [title, status] of [[`E2E Clio ${stamp}`, "published"], [`E2E Draft ${stamp}`, "draft"]] as const) {
    await page.goto("/admin/services/new");
    await page.getByLabel("Category").selectOption("car_rental");
    await page.getByLabel("Title (FR)").fill(title);
    await page.getByLabel("Short line (FR)").fill("5 places");
    await page.getByLabel("Description (FR)").fill("Citadine.");
    await page.getByLabel("Price unit").selectOption("per_day");
    await page.getByLabel("Price from (MAD)").fill("280");
    await page.getByLabel("Status").selectOption(status);
    await page.getByRole("button", { name: "Create service" }).click();
    await expect(page).toHaveURL(/\/admin\/services\/[0-9a-f-]{36}\?created=1$/);
  }

  const guest = await browser.newContext({ locale: "fr-FR" });
  const g = await guest.newPage();
  await g.goto(`${guestPath}/services?category=car_rental`);
  await expect(g.getByRole("heading", { name: `E2E Clio ${stamp}` })).toBeVisible();
  await expect(g.getByText("dès 280 MAD").first()).toBeVisible();
  await expect(g.getByText(`E2E Draft ${stamp}`)).toHaveCount(0);
  await guest.close();
});

test("staff set a LOCAGA discount; guests see the normal price struck through and the discounted price", async ({ page, browser }) => {
  await signIn(page);
  await page.goto("/admin/services/new");
  await page.getByLabel("Category").selectOption("car_rental");
  await page.getByLabel("Title (FR)").fill(`E2E Promo ${stamp}`);
  await page.getByLabel("Short line (FR)").fill("5 places");
  await page.getByLabel("Description (FR)").fill("Citadine en promotion.");
  await page.getByLabel("Price unit").selectOption("per_day");
  await page.getByLabel("Price from (MAD)").fill("280");
  await page.getByLabel("Status").selectOption("published");

  // Out-of-range discount is refused, the admin's edits are kept.
  await page.getByLabel("LOCAGA discount (%)").fill("60");
  await page.getByRole("button", { name: "Create service" }).click();
  await expect(page.getByText("A percentage from 0 to 50, e.g. 10 or 12,5.")).toBeVisible();
  await expect(page.getByLabel("Title (FR)")).toHaveValue(`E2E Promo ${stamp}`);

  await page.getByLabel("LOCAGA discount (%)").fill("15");
  await page.getByRole("button", { name: "Create service" }).click();
  await expect(page).toHaveURL(/\/admin\/services\/[0-9a-f-]{36}\?created=1$/);
  const serviceUrl = page.url().replace(/\?created=1$/, "");
  await expect(page.getByLabel("LOCAGA discount (%)")).toHaveValue("15");
  await page.goto("/admin/services");
  await expect(page.getByRole("row", { name: new RegExp(`E2E Promo ${stamp}`) }).getByTestId("admin-service-discount")).toBeVisible();

  const guest = await browser.newContext({ locale: "fr-FR" });
  const g = await guest.newPage();
  await g.goto(`${guestPath}/services?category=car_rental`);
  const card = g.getByRole("listitem").filter({ hasText: `E2E Promo ${stamp}` });
  await expect(card.getByTestId("list-price")).toHaveText("280 MAD"); // 280 MAD struck through
  await expect(card.getByTestId("price")).toHaveText("238 MAD"); // 280 − 15 %
  await expect(card.getByTestId("discount-badge")).toHaveText("−15\u00a0% avec LOCAGA");
  await card.getByRole("link").click();
  await expect(g.getByTestId("discount-note")).toHaveText("Réduction LOCAGA de 15\u00a0% déjà appliquée");

  // Removing the discount removes it everywhere for guests.
  await page.goto(serviceUrl);
  await page.getByLabel("LOCAGA discount (%)").fill("");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
  await g.goto(`${guestPath}/services?category=car_rental`);
  await expect(card.getByTestId("price")).toHaveText("280 MAD");
  await expect(card.getByTestId("list-price")).toHaveCount(0);
  await expect(card.getByTestId("discount-badge")).toHaveCount(0);
  await guest.close();
});

test("the service list can be searched and filtered, and the filters survive a reload", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/services");
  const search = page.getByRole("searchbox", { name: "Search by name or provider" });
  const clio = page.getByRole("row", { name: new RegExp(`E2E Clio ${stamp}`) });
  const draft = page.getByRole("row", { name: new RegExp(`E2E Draft ${stamp}`) });
  await expect(clio).toBeVisible();
  await expect(page.getByTestId("service-count")).toHaveText(/^\d+ services$/);

  // Case and accents are ignored; typing keeps the focus while the list updates.
  await expect(async () => {
    await search.fill("");
    await search.pressSequentially(`é2e CLIO ${stamp}`);
    await expect(page).toHaveURL(/[?&]q=/, { timeout: 2_000 });
  }).toPass();
  await expect(page.getByTestId("service-count")).toHaveText(/^1 of \d+ services$/);
  await expect(clio).toBeVisible();
  await expect(search).toBeFocused();

  await search.fill(stamp);
  await page.getByLabel("Category", { exact: true }).selectOption("car_rental");
  await page.getByLabel("Status", { exact: true }).selectOption("hidden");
  await expect(page).toHaveURL(new RegExp(`\\?q=${stamp}&category=car_rental&status=hidden$`));
  await expect(draft).toBeVisible();
  await expect(clio).toHaveCount(0);

  await page.reload();
  await expect(search).toHaveValue(stamp);
  await expect(page.getByLabel("Status", { exact: true })).toHaveValue("hidden");
  await expect(draft).toBeVisible();
  await expect(clio).toHaveCount(0);

  await page.goto(`/admin/services?q=${stamp}&category=beauty`);
  await expect(page.getByText("No service matches these filters.")).toBeVisible();
  await page.getByRole("link", { name: "Reset filters" }).click();
  await expect(page).toHaveURL(/\/admin\/services$/);
  await expect(search).toHaveValue("");
  await expect(clio).toBeVisible();
});

test("on a phone the service list stacks: name, price and switch fit without scrolling sideways", async ({ page }) => {
  await signIn(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/admin/services?q=${stamp}`);
  const row = page.getByRole("row", { name: new RegExp(`E2E Clio ${stamp}`) });
  await row.scrollIntoViewIfNeeded();
  for (const part of [row.getByRole("link"), row.getByText(/280\sMAD/), row.getByRole("switch")]) {
    await expect(part).toBeInViewport({ ratio: 1 });
  }
  const overflow = await page.getByRole("table").evaluate((t) => t.parentElement!.scrollWidth - t.parentElement!.clientWidth);
  expect(overflow).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("the switch hides a service from guests and publishes it again", async ({ page, browser }) => {
  // Uses the service this file created, never a seeded one: other specs run in parallel.
  await signIn(page);
  await page.goto(`/admin/services?q=${encodeURIComponent(`E2E Clio ${stamp}`)}`);
  const toggle = page.getByRole("switch", { name: `Published: E2E Clio ${stamp}` });
  await expect(toggle).toHaveAttribute("aria-checked", "true");

  const guest = await browser.newContext({ locale: "fr-FR" });
  const g = await guest.newPage();
  const catalogue = `${guestPath}/services?category=car_rental`;
  const heading = g.getByRole("heading", { name: `E2E Clio ${stamp}` });
  await g.goto(catalogue);
  const servicePath = (await g.getByRole("listitem").filter({ has: heading }).getByRole("link").first().getAttribute("href"))!;
  expect((await g.request.get(servicePath)).status()).toBe(200);

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(toggle).toHaveAttribute("aria-busy", "false"); // saved, not only shown
  await expect(page).toHaveURL(/\/admin\/services\?q=/); // the row's link didn't swallow the click
  await g.goto(catalogue);
  await expect(heading).toHaveCount(0);
  expect((await g.request.get(servicePath)).status()).toBe(404);

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect(toggle).toHaveAttribute("aria-busy", "false");
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await g.goto(catalogue);
  await expect(heading).toBeVisible();
  expect((await g.request.get(servicePath)).status()).toBe(200);
  await guest.close();
});

test("when the change can't be saved, the switch goes back and says so", async ({ page }) => {
  await signIn(page);
  await page.goto(`/admin/services?q=${encodeURIComponent(`E2E Clio ${stamp}`)}`);
  const toggle = page.getByRole("switch", { name: `Published: E2E Clio ${stamp}` });
  await page.route("**/admin/services*", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  await toggle.click();
  await expect(page.getByRole("row").getByRole("alert")).toHaveText("Not saved. Check your connection and try again.");
  await expect(toggle).toHaveAttribute("aria-checked", "true");
});
