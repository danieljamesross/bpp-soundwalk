import { expect, test } from "@playwright/test";
import { begin, map, stageList } from "./support";

test.beforeEach(async ({ page }) => {
  await begin(page);
});

test("the stage list plays a stage in the player, and Stop closes it", async ({
  page,
}) => {
  const list = await stageList(page);
  await expect(list.getByRole("listitem")).toHaveCount(10);
  await list
    .getByRole("button", { name: "Play Stage 2: Wildlife & Nature" })
    .click();
  // Whether the sound itself plays depends on the browser's codecs (open
  // source Chromium has no AAC), so check the player, not the audio.
  const player = page.getByRole("region", { name: "Audio player" });
  await expect(player).toBeVisible();
  await expect(player.getByText("Stage 2: Wildlife & Nature")).toBeVisible();
  await player.getByRole("button", { name: "Stop" }).click();
  await expect(player).toBeHidden();
});

test("a signpost shows directions to its stage", async ({ page }) => {
  await map(page)
    .getByRole("button", { name: "Directions to stage 3" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Directions to stage 3" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Look for a large oak")).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
});

for (const [button, dialog, close] of [
  ["Instructions", "Instructions", "Close instructions"],
  ["Credits", "Credits", "Close credits"],
]) {
  test(`${button} opens from the map and closes`, async ({ page }) => {
    await map(page).getByRole("button", { name: button, exact: true }).click();
    const sheet = page.getByRole("dialog", { name: dialog });
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: close }).click();
    await expect(sheet).toBeHidden();
  });
}

test("the map's controls work from the keyboard", async ({ page }) => {
  const help = map(page).getByRole("button", { name: "Instructions" });
  await help.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("dialog", { name: "Instructions" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Instructions" })).toBeHidden();

  const stage = map(page).getByRole("button", {
    name: "Play Stage 4: Mysterious Hand Carving",
  });
  await stage.focus();
  await page.keyboard.press(" ");
  await expect(
    page
      .getByRole("region", { name: "Audio player" })
      .getByText("Stage 4: Mysterious Hand Carving"),
  ).toBeVisible();
});
