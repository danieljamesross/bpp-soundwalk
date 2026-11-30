import { expect, test } from "@playwright/test";

// Playwright can only take a page offline with its service worker still
// answering in Chromium.
test.skip(({ browserName }) => browserName !== "chromium", "Chromium only");

test("the app opens offline once it has been visited", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  // The offline controls appear once the service worker is registered.
  await expect(
    page.getByRole("button", { name: /Save sounds for offline use/ }).first(),
  ).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Begin the soundwalk" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Begin the soundwalk" }).click();
  await expect(page.locator("#map svg")).toBeVisible();
});
