import { expect, test } from "@playwright/test";
import { begin, collectErrors } from "./support";

test("loads cleanly", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Beckenham Place Park Soundwalk" }),
  ).toBeAttached();
  await expect(
    page.getByRole("button", { name: "Begin the soundwalk" }),
  ).toBeVisible();
  // Nothing pokes out sideways, on any screen size.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("Begin opens the map and moves focus to it", async ({ page }) => {
  const errors = collectErrors(page);
  await begin(page);
  await expect(page.locator("#intro")).toBeHidden();
  await expect(
    page.getByRole("heading", { name: "Soundwalk map" }),
  ).toBeFocused();
  // Every stage, its directions sign (bar the first) and the map's own
  // controls are buttons.
  const buttons = page.locator("#map [role=button]");
  await expect(buttons).toHaveCount(10 + 9 + 3);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("the stage list sits open beside the map on wide screens only", async ({
  page,
  isMobile,
}) => {
  await begin(page);
  const panel = page.locator("#stages-panel");
  if (isMobile) await expect(panel).not.toHaveAttribute("open");
  else await expect(panel).toHaveAttribute("open");
});
