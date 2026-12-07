import { expect, test } from "@playwright/test";

// Deployment smoke test: also run against production with E2E_BASE_URL.
test("health endpoint responds ok", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.ok()).toBe(true);
  expect((await res.json()).status).toBe("ok");
});

test("home page renders without horizontal overflow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "LOCAGA Pass" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
});

test("the site has a favicon and a home-screen icon (no 404 in the browser console)", async ({ page, request }) => {
  await page.goto("/p/k7m2q9xdpa");
  await expect(page.locator('link[rel="icon"]'), "no <link rel=icon> on the page").not.toHaveCount(0);
  await expect(page.locator('link[rel="apple-touch-icon"]'), "no <link rel=apple-touch-icon>").not.toHaveCount(0);
  const icon = await page.locator('link[rel="icon"]').first().getAttribute("href");
  const apple = await page.locator('link[rel="apple-touch-icon"]').first().getAttribute("href");
  for (const [href, type] of [[icon, "image/svg+xml"], [apple, "image/png"]] as const) {
    expect(href, type).toBeTruthy();
    const res = await request.get(href!);
    expect(res.status(), href!).toBe(200);
    expect(res.headers()["content-type"], href!).toContain(type);
  }
});

test("security headers are present on guest, staff, error and API responses", async ({ request }) => {
  // Includes a 404 and an API route: the headers must not depend on the page rendering successfully.
  for (const path of ["/p/k7m2q9xdpa", "/login", "/p/zzzzzzzzzz", "/api/health"]) {
    const headers = (await request.get(path, { maxRedirects: 0 })).headers();
    const csp = headers["content-security-policy"];
    expect(csp, `${path}: Content-Security-Policy missing`).toBeDefined();
    expect(csp, path).toContain("default-src 'self'");
    expect(csp, path).toContain("frame-ancestors 'none'");
    expect(csp, path).toContain("object-src 'none'");
    expect(csp, path).toContain("form-action 'self'");
    expect(csp, path).toContain("base-uri 'self'");
    // A production build must never allow eval (only `next dev` needs it).
    expect(csp, path).not.toContain("'unsafe-eval'");
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    expect(headers["x-frame-options"], path).toBe("DENY");
    expect(headers["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"], path).toContain("camera=()");
    expect(headers["x-powered-by"], path).toBeUndefined();
  }
});

test("the browser actually enforces the CSP (blocks foreign images, plugins and form posts)", async ({ page }) => {
  // "No violations" alone would also pass with NO policy at all, so here we provoke
  // violations and check the browser blocks them. (Not eval: Playwright's page.evaluate
  // goes through DevTools, which switches off the page's CSP eval check, so an eval
  // probe can't prove anything. The header test asserts 'unsafe-eval' is absent instead.)
  const leaked: string[] = [];
  // Chromium reports CSP-blocked requests as failed with error "csp" (WebKit never
  // starts them). Any other outcome means the browser really tried to reach the host.
  const isForeign = (url: string) => url.includes("csp-test.invalid");
  page.on("requestfinished", (request) => {
    if (isForeign(request.url())) leaked.push(request.url());
  });
  page.on("requestfailed", (request) => {
    if (isForeign(request.url()) && !/^csp$|BLOCKED_BY_CSP/i.test(request.failure()?.errorText ?? "")) leaked.push(`${request.url()} (${request.failure()?.errorText})`);
  });
  await page.goto("/p/k7m2q9xdpa");
  const blocked = await page.evaluate(async () => {
    const seen = new Set<string>();
    document.addEventListener("securitypolicyviolation", (event) => seen.add(event.effectiveDirective));

    const img = document.createElement("img");
    img.src = "https://csp-test.invalid/pixel.png"; // img-src 'self' blob: data:
    document.body.appendChild(img);

    const object = document.createElement("object");
    object.data = "/api/health"; // object-src 'none' (even same-origin)
    document.body.appendChild(object);

    const form = document.createElement("form");
    form.method = "post";
    form.action = "https://csp-test.invalid/steal"; // form-action 'self'
    document.body.appendChild(form);
    form.submit();

    const deadline = Date.now() + 5000;
    while (seen.size < 3 && Date.now() < deadline) await new Promise((r) => setTimeout(r, 50));
    return [...seen].sort();
  });
  expect(blocked).toEqual(expect.arrayContaining(["form-action", "img-src", "object-src"]));
  expect(leaked, "nothing may be sent to the foreign host").toEqual([]);
});

test("another website cannot frame the staff login (clickjacking)", async ({ page, baseURL }) => {
  // A fake third-party page (served by Playwright, never hits the network) embeds /login.
  await page.route("http://attacker.example/", (route) =>
    route.fulfill({ contentType: "text/html", body: `<iframe src="${baseURL}/login" width="600" height="400"></iframe>` }),
  );
  await page.goto("http://attacker.example/");
  await page.waitForTimeout(1500);
  const framed = page.frames().find((frame) => frame !== page.mainFrame());
  // Blocked frames end up as an error/blank page: the login form must not be there.
  const hasLoginForm = framed ? await framed.getByRole("button", { name: "Sign in" }).count().catch(() => 0) : 0;
  expect(hasLoginForm).toBe(0);
});

test("the browser reports no CSP violations while using the guest page", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (msg) => {
    if (/Content Security Policy|Refused to (load|execute|apply)/i.test(msg.text())) violations.push(msg.text());
  });
  await page.goto("/p/k7m2q9xdpa");
  await page.getByRole("link", { name: /Dromadaires|Sunset camel/ }).first().click();
  await page.waitForLoadState("networkidle");
  expect(violations).toEqual([]);
});
