/**
 * Records the demo as two videos (backup if the network fails during the meeting).
 *
 *   DEMO_ADMIN_PASSWORD='…' npm run demo:video                 # against production
 *   DEMO_BASE_URL=http://localhost:3000 DEMO_ADMIN_PASSWORD=LocagaDemo-2026 npm run demo:video
 *
 * Output: demo-video/1-guest-iphone.webm and demo-video/2-admin-laptop.webm (git-ignored).
 * Note: it creates ONE real request ("Démo Vidéo") in the target environment and completes it.
 */
import { mkdirSync, renameSync } from "node:fs";
import path from "node:path";
import { chromium, devices, webkit, type Page } from "@playwright/test";

const BASE = (process.env.DEMO_BASE_URL ?? "https://locaga-pass.vercel.app").replace(/\/$/, "");
const PASSWORD = process.env.DEMO_ADMIN_PASSWORD;
const OUT = path.join(process.cwd(), "demo-video");
const SLUG = "k7m2q9xdpa";

if (!PASSWORD) {
  console.error("Set DEMO_ADMIN_PASSWORD (the admin password for this environment).");
  process.exit(1);
}

const pause = (page: Page, ms = 1200) => page.waitForTimeout(ms);
async function smoothScroll(page: Page, y: number) {
  await page.evaluate((to) => window.scrollTo({ top: to, behavior: "smooth" }), y);
  await pause(page, 1400);
}

async function guestVideo(): Promise<string> {
  const browser = await webkit.launch({ slowMo: 120 });
  const context = await browser.newContext({ ...devices["iPhone 15"], locale: "fr-FR", recordVideo: { dir: OUT, size: { width: 393, height: 852 } } });
  const page = await context.newPage();
  await page.goto(`${BASE}/p/${SLUG}`);
  await pause(page, 2500); // welcome + Wi-Fi
  await page.getByRole("button", { name: "Copier le mot de passe" }).click();
  await pause(page, 1500);
  await smoothScroll(page, 650);
  await smoothScroll(page, 1500);
  await smoothScroll(page, 2400);
  await smoothScroll(page, 0);
  await page.getByRole("link", { name: /Dromadaires au coucher du soleil/ }).first().click();
  await page.getByRole("heading", { level: 1 }).waitFor();
  await pause(page, 2000);
  await smoothScroll(page, 700);
  await page.getByRole("button", { name: "Ajouter une personne" }).click();
  await page.getByLabel("Votre nom").fill("Démo Vidéo");
  await page.getByLabel("WhatsApp").fill("+44 7700 900123");
  await pause(page, 1200);
  await page.getByRole("button", { name: "Envoyer" }).click();
  // Wait for the outcome; if the form shows an error (e.g. rate limit), say so clearly.
  // (Only alerts inside the form: Next's route announcer is also role="alert".)
  const alert = page.locator("form [role=alert]");
  await page.getByTestId("request-reference").or(alert).first().waitFor({ timeout: 60_000 });
  if (await alert.count()) throw new Error(`The request form refused the submission: "${(await alert.first().textContent())?.trim()}" (a reseed clears rate limits)`);
  const reference = (await page.getByTestId("request-reference").textContent())!.trim();
  await pause(page, 3500);
  const video = page.video();
  await context.close();
  await browser.close();
  renameSync(await video!.path(), path.join(OUT, "1-guest-iphone.webm"));
  return reference;
}

async function adminVideo(reference: string) {
  const browser = await chromium.launch({ slowMo: 150 });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: OUT, size: { width: 1280, height: 720 } } });
  const page = await context.newPage();
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email").fill("admin@locaga.demo");
  await page.getByLabel("Password").fill(PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/admin$/);
  await pause(page, 2500);
  await page.goto(`${BASE}/admin/requests?status=new`);
  await pause(page, 1500);
  await page.getByRole("link", { name: reference }).click();
  await page.getByRole("button", { name: "Confirm" }).waitFor();
  await pause(page, 2500);
  await page.getByRole("button", { name: "Confirm" }).click();
  await page.getByRole("button", { name: "Complete…" }).click();
  await page.getByLabel("Final sale amount (MAD)").fill("1200");
  await pause(page, 1000);
  await page.getByRole("button", { name: "Mark as completed" }).click();
  await page.getByText("Confirmed → Completed").waitFor();
  await pause(page, 2000);
  await page.goto(`${BASE}/admin/analytics`);
  await page.locator(".recharts-surface").waitFor();
  await pause(page, 2000);
  const box = await page.locator(".recharts-surface").boundingBox();
  if (box) for (const x of [0.3, 0.6, 0.95]) await page.mouse.move(box.x + box.width * x, box.y + box.height * 0.5, { steps: 12 });
  await smoothScroll(page, 700);
  await smoothScroll(page, 0);
  await page.goto(`${BASE}/admin/properties`);
  await pause(page, 2000);
  await page.getByRole("link", { name: /Appartement Océan/ }).first().click();
  await pause(page, 2500);
  const video = page.video();
  await context.close();
  await browser.close();
  renameSync(await video!.path(), path.join(OUT, "2-admin-laptop.webm"));
}

(async () => {
  mkdirSync(OUT, { recursive: true });
  console.log(`Recording against ${BASE}…`);
  const reference = await guestVideo();
  console.log(`  guest flow done (request ${reference})`);
  await adminVideo(reference);
  console.log(`✔ Videos saved in ${OUT}/ (1-guest-iphone.webm, 2-admin-laptop.webm)`);
})().catch((error) => {
  console.error("✖ Recording failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
