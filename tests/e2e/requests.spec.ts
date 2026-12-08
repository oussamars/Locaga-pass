import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";

/*
 * Workflow 2 end to end: guest request → admin confirm → complete → guest sees it.
 * Runs on ONE project only (see playwright.config.ts) and in order, because all test
 * traffic shares one IP and the public form is rate-limited (10 per 10 min).
 */
test.describe.configure({ mode: "serial" });
test.use({ locale: "fr-FR" });

const OCEAN = "/p/k7m2q9xdpa";
const PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "LocagaDemo-2026";

async function openCamelRide(page: Page) {
  await page.goto(`${OCEAN}/services?category=activity`);
  await page.getByRole("heading", { name: "Dromadaires au coucher du soleil" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Dromadaires au coucher du soleil" })).toBeVisible();
}

async function adminPage(browser: Browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "en-GB" });
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByLabel("Email").fill("admin@locaga.demo");
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  return { page, context };
}

let reference = "";

test("invalid input is rejected with field messages, nothing is sent", async ({ page }) => {
  await openCamelRide(page);
  await page.getByLabel("WhatsApp").fill("123");
  await page.getByRole("button", { name: "Envoyer" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Vérifiez les champs" })).toBeVisible();
  await expect(page.getByText("Champ obligatoire.")).toBeVisible(); // name
  await expect(page.getByText(/Numéro invalide/)).toBeVisible();
  await expect(page).toHaveURL(/\/services\//); // still on the form
});

test("guest sends a request; an injected price is ignored by the server", async ({ page }) => {
  await openCamelRide(page);
  await page.getByRole("button", { name: "Ajouter une personne" }).click(); // 2 → 3 people
  await page.getByLabel("Votre nom").fill("Sara Martin");
  await page.getByLabel("WhatsApp").fill("+33 6 12 34 56 78");
  // Tampering attempt: add a price field to the form before submitting.
  await page.locator("form").first().evaluate((form) => {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = "estimatedAmountMinor";
    input.value = "1";
    form.appendChild(input);
  });
  // Live hint with the seeded −10 % LOCAGA discount: 3 × 342 = 1 026 MAD, normal price 1 140 MAD struck through.
  await expect(page.getByTestId("estimate-final")).toHaveText("1 026 MAD".replaceAll(" ", "\u00a0"));
  await expect(page.getByTestId("estimate-list")).toHaveText("1 140 MAD".replaceAll(" ", "\u00a0"));
  await expect(page.getByTestId("saving-note")).toContainText("vous économisez 114");
  await page.getByRole("button", { name: "Envoyer" }).click();

  await expect(page).toHaveURL(/\/requests\/REQ-[2-9A-HJKMNP-Z]{6}\?sent=1$/);
  await expect(page.getByRole("heading", { level: 1, name: "Demande envoyée" })).toBeVisible();
  await expect(page.getByTestId("request-status")).toHaveText("Reçue");
  await expect(page.getByTestId("estimate-amount")).toHaveText("1 026 MAD".replaceAll(" ", "\u00a0")); // server estimate, not 0,01
  await expect(page.getByTestId("estimate-list")).toHaveText("1 140 MAD".replaceAll(" ", "\u00a0"));
  await expect(page.getByTestId("request-discount")).toHaveText("−10\u00a0% avec LOCAGA");
  await expect(page.getByText("Prix final confirmé sur WhatsApp")).toBeVisible();
  await expect(page.getByTestId("paid-amount")).toHaveCount(0); // nothing paid yet
  await expect(page.getByText("Sara")).toHaveCount(0); // no personal data on the public page
  reference = (await page.getByTestId("request-reference").textContent())!.trim();

  // Accessibility of the status page (axe, WCAG A/AA): no serious or critical violations.
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
});

test("admin confirms then completes the request with a final amount", async ({ browser }) => {
  test.skip(!reference, "previous test must pass");
  const { page, context } = await adminPage(browser);
  await page.goto("/admin/requests?status=new");
  await page.getByRole("link", { name: reference }).click();
  await expect(page).toHaveURL(/\/admin\/requests\/[0-9a-f-]{36}$/); // on the detail page, not the list
  await expect(page.getByRole("heading", { name: "Guest" }).locator("..")).toContainText("Sara Martin");
  await expect(page.getByText("1 026,00 MAD")).toBeVisible(); // estimate on the admin side too
  await expect(page.getByTestId("admin-discount")).toHaveText(/^incl\. 10\s%\sLOCAGA discount \(normal price 1\s140,00\sMAD\)$/);

  const wa = page.getByRole("link", { name: "Message on WhatsApp" });
  await expect(wa).toHaveAttribute("href", new RegExp(`^https://wa\\.me/33612345678\\?text=.*${reference}`));

  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByRole("button", { name: "Complete…" })).toBeVisible();
  await page.getByRole("button", { name: "Complete…" }).click();
  await page.getByLabel("Final sale amount (MAD)").fill("1 200");
  await page.getByRole("button", { name: "Mark as completed" }).click();
  await expect(page.getByTestId("final-amount")).toHaveText("1 200,00 MAD".replaceAll(" ", " "));
  await expect(page.getByText("Confirmed → Completed")).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirm" })).toHaveCount(0); // no actions on a closed request

  await page.getByLabel("Add an internal note").fill("Paid in cash — demo");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByText("Internal note")).toBeVisible();
  await expect(page.getByText("“Paid in cash — demo”")).toBeVisible();
  await context.close();
});

test("guest status page reflects the completed request", async ({ page }) => {
  test.skip(!reference, "previous test must pass");
  await page.goto(`${OCEAN}/requests/${reference}`);
  await expect(page.getByTestId("request-status")).toHaveText("Terminée");
  await expect(page.getByText("Confirmée par LOCAGA")).toBeVisible();
  // Once completed, the amount actually paid replaces the (outdated) estimate.
  await expect(page.getByText("Montant réglé")).toBeVisible();
  await expect(page.getByTestId("paid-amount")).toHaveText("1 200 MAD".replaceAll(" ", "\u00a0"));
  await expect(page.getByTestId("estimate-amount")).toHaveCount(0);
});

test("a guessed reference on the wrong property is a 404", async ({ page }) => {
  test.skip(!reference, "previous test must pass");
  const res = await page.goto(`/p/t4hz8n3wve/requests/${reference}`);
  expect(res?.status()).toBe(404);
});

test("guest follows their requests in 'Mes demandes' and can add one from another phone", async ({ browser, page }) => {
  // A fresh phone has an empty list.
  await page.goto(`${OCEAN}/requests`);
  await expect(page.getByRole("heading", { name: "Aucune demande pour le moment" })).toBeVisible();

  // Send a request, then open "Demandes" from the bottom bar.
  await openCamelRide(page);
  await page.getByLabel("Votre nom").fill("Lina Suivi");
  await page.getByLabel("WhatsApp").fill("+33 6 22 33 44 55");
  await page.getByRole("button", { name: "Envoyer" }).click();
  const ref = (await page.getByTestId("request-reference").textContent())!.trim();
  await page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link", { name: "Demandes" }).click();
  await expect(page).toHaveURL(new RegExp(`${OCEAN}/requests$`));
  const item = page.getByTestId("my-requests").getByRole("listitem").filter({ hasText: ref });
  await expect(item).toContainText("Dromadaires au coucher du soleil");
  await expect(item.getByTestId("my-request-status")).toHaveText("Reçue");
  await expect(page.getByText("Lina")).toHaveCount(0); // no personal data in the list
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);

  // The home page shows a shortcut while requests are open.
  await page.goto(OCEAN);
  await expect(page.getByTestId("home-my-requests")).toContainText("1 demande en cours");

  // LOCAGA confirms → the guest's list shows the new status.
  const { page: admin, context } = await adminPage(browser);
  await admin.goto("/admin/requests?status=new");
  await admin.getByRole("link", { name: ref }).click();
  await admin.getByRole("button", { name: "Confirm" }).click();
  await expect(admin.getByRole("button", { name: "Complete…" })).toBeVisible();
  await context.close();
  await page.goto(`${OCEAN}/requests`);
  await expect(item.getByTestId("my-request-status")).toHaveText("Confirmée");

  // Another apartment never lists it, even with the reference forced into its cookie.
  await page.goto("/p/t4hz8n3wve/requests");
  await expect(page.getByText(ref)).toHaveCount(0);
  await page.context().addCookies([{ name: "lp_req", value: ref, domain: new URL(page.url()).hostname, path: "/p/t4hz8n3wve" }]);
  await page.reload();
  await expect(page.getByText(ref)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Aucune demande pour le moment" })).toBeVisible();

  // A second phone adds it by typing the reference (any case, with or without "REQ-").
  const phone2 = await browser.newContext({ locale: "fr-FR" });
  const second = await phone2.newPage();
  await second.goto(`${OCEAN}/requests`);
  const field = second.getByLabel("Référence");
  const find = second.getByRole("button", { name: "Rechercher", exact: true });
  await field.fill("abc");
  await find.click();
  await expect(second.getByRole("alert").filter({ hasText: "Format attendu" })).toBeVisible();
  await field.fill("REQ-XXXXXX");
  await find.click();
  await expect(second.getByRole("alert").filter({ hasText: "Aucune demande avec cette référence" })).toBeVisible();
  await field.fill(ref.replace("REQ-", "").toLowerCase());
  await find.click();
  await expect(second).toHaveURL(new RegExp(`${OCEAN}/requests/${ref}$`));
  await expect(second.getByTestId("request-status")).toHaveText("Confirmée");
  await second.goto(`${OCEAN}/requests`);
  await expect(second.getByTestId("my-requests")).toContainText(ref);
  await phone2.close();
});

test("an open admin tab shows newly arrived requests without a reload", async ({ browser, page }) => {
  const { page: admin, context } = await adminPage(browser);
  // On the overview: its table sits under the banner's corner, which once covered it.
  await admin.goto("/admin");
  await expect(admin.getByTestId("new-request-banner")).toHaveCount(0);

  // A guest sends a request from their phone.
  await openCamelRide(page);
  await page.getByLabel("Votre nom").fill("Live Demo");
  await page.getByLabel("WhatsApp").fill("+33 6 11 22 33 44");
  await page.getByRole("button", { name: "Envoyer" }).click();
  await expect(page.getByTestId("request-reference")).toBeVisible();

  // The admin tab refreshes on focus (and every 30 s while visible). Under load, a focus
  // event fired before the page has hydrated is lost (no listener yet), so retry it; the
  // page is never reloaded, which is what this test proves.
  await expect(async () => {
    await admin.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(admin.getByTestId("new-request-banner")).toContainText("new request", { timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
  await expect(admin).toHaveTitle(/^\(\d+\) /);
  // Visible is not enough: the banner must be the top element where it is drawn.
  const onTop = await admin.getByTestId("new-request-banner").evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return hit !== null && el.contains(hit);
  });
  expect(onTop).toBe(true);

  await context.close();
});

test("the public form is rate-limited", async ({ page }) => {
  // Three requests were already accepted above; the limit is 10 per 10 minutes per IP.
  let limited = false;
  for (let i = 0; i < 11 && !limited; i++) {
    await openCamelRide(page);
    await page.getByLabel("Votre nom").fill(`Rate Test ${i}`);
    await page.getByLabel("WhatsApp").fill("+33 6 00 00 00 00");
    await page.getByRole("button", { name: "Envoyer" }).click();
    // Wait for a real outcome: either the status page (accepted) or the rate-limit message.
    const rateLimited = page.getByRole("alert").filter({ hasText: "Trop de demandes" });
    await expect(rateLimited.or(page.getByTestId("request-reference"))).toBeVisible();
    limited = await rateLimited.isVisible();
  }
  expect(limited).toBe(true);
});
