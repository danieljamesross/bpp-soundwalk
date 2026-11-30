import { expect, type Page } from "@playwright/test";

/** Collects console errors and uncaught exceptions. */
export function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

/** The map's interactive SVG groups, once it has loaded. */
export const map = (page: Page) => page.locator("#map");

/** Opens the app and taps Begin, then waits for the map to load. */
export async function begin(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Begin the soundwalk" }).click();
  await expect(
    page.getByRole("heading", { name: "Soundwalk map" }),
  ).toBeAttached();
  await expect(map(page)).not.toHaveAttribute("aria-busy");
}

/** Opens the "All stages" list, which is collapsed on phones. */
export async function stageList(page: Page) {
  const panel = page.locator("#stages-panel");
  if (!(await panel.evaluate((el) => (el as HTMLDetailsElement).open))) {
    await page.getByText("All stages").click();
  }
  return page.locator("#stage-list");
}
