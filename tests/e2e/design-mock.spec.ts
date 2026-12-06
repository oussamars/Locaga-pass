import { expect, test } from "@playwright/test";

// M1 acceptance: the guest mock renders without horizontal overflow at common phone widths.
for (const theme of ["coastal"]) {
  for (const path of ["", "/service"]) {
  for (const width of [375, 390, 430]) {
    test(`guest mock ${theme}${path} @${width}px has no horizontal overflow`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`/design/${theme}${path}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    });
  }
  }
}

test("request estimate updates with the number of people", async ({ page }) => {
  await page.goto("/design/coastal/service");
  await expect(page.getByText(/1\s100 MAD/)).toBeVisible();
  await page.getByRole("button", { name: "Ajouter une personne" }).click();
  await expect(page.getByText(/1\s650 MAD/)).toBeVisible();
});

test("unknown design theme returns 404", async ({ page }) => {
  const res = await page.goto("/design/does-not-exist");
  expect(res?.status()).toBe(404);
});
