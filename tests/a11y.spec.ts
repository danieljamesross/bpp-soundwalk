import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// WCAG 2.2 A and AA, plus axe's best-practice rules.
const TAGS = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22aa",
  "best-practice",
];

async function expectNoViolations(page: Page) {
  // Screens and dialogs fade in; check colours once they have.
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== "running"),
  );
  const { violations } = await new AxeBuilder({ page })
    .withTags(TAGS)
    .analyze();
  // Summarise rather than dumping axe's full result objects, so a failure
  // says what is wrong and where.
  const summary = violations.map((violation) => ({
    rule: violation.id,
    impact: violation.impact,
    help: violation.help,
    targets: violation.nodes.map((node) => node.target.join(" ")),
  }));
  expect(summary).toEqual([]);
}

test("the intro has no accessibility violations", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Begin the soundwalk" }),
  ).toBeVisible();
  await expectNoViolations(page);
});

test.describe("the walk", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Begin the soundwalk" }).click();
    await expect(page.locator("#map")).not.toHaveAttribute("aria-busy");
  });

  test("has no accessibility violations", async ({ page }) => {
    await expectNoViolations(page);
  });

  test("with the stage list open and a stage playing, has none", async ({
    page,
  }) => {
    const panel = page.locator("#stages-panel");
    if (!(await panel.evaluate((el) => (el as HTMLDetailsElement).open))) {
      await page.getByText("All stages").click();
    }
    await page
      .getByRole("button", { name: "Play Stage 1: Park Life" })
      .last()
      .click();
    await expect(
      page.getByRole("region", { name: "Audio player" }),
    ).toBeVisible();
    await expectNoViolations(page);
  });

  for (const [button, dialog] of [
    ["Instructions", "Instructions"],
    ["Credits", "Credits"],
    ["Directions to stage 5", "Directions to stage 5"],
  ]) {
    test(`${dialog} has no accessibility violations`, async ({ page }) => {
      await page
        .locator("#map")
        .getByRole("button", { name: button, exact: true })
        .click();
      await expect(page.getByRole("dialog", { name: dialog })).toBeVisible();
      await expectNoViolations(page);
    });
  }
});
