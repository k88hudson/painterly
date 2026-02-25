import { test, expect } from "@playwright/test";

test("visual gallery matches baseline", async ({ page }) => {
  await page.goto("/tests/visual/fixture.html");
  await page.waitForSelector("body[data-ready]");
  await expect(page).toHaveScreenshot("gallery.png", { fullPage: true });
});
