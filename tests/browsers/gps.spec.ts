import { expect, test } from "@playwright/test";
import { begin, map } from "./support";

// The start of the walk, behind The Mansion (stage 0 in app.js).
const START = { latitude: 51.418608, longitude: -0.018684, accuracy: 5 };

test.use({ permissions: ["geolocation"] });

test("arriving at a stage plays it and points to the next", async ({
  page,
  context,
}) => {
  await context.setGeolocation(START);
  await begin(page);
  await expect(page.locator("#gps-status")).toHaveText(
    /^GPS on\. Stage 1 is about \d+\u00a0m away\.$/,
  );
  await expect(
    page
      .getByRole("region", { name: "Audio player" })
      .getByText("Introduction"),
  ).toBeVisible();
});

test("far from the park, it says so", async ({ page, context }) => {
  await context.setGeolocation({ latitude: 51.5007, longitude: -0.1246 });
  await begin(page);
  await expect(page.locator("#gps-status")).toHaveText(
    /You’re [\d.]+\u00a0km from the park/,
  );
  await expect(page.getByRole("region", { name: "Audio player" })).toBeHidden();
});

test("waits for an accurate fix before triggering", async ({
  page,
  context,
}) => {
  await context.setGeolocation({ ...START, accuracy: 200 });
  await begin(page);
  await expect(page.locator("#gps-status")).toHaveText(
    "Waiting for a more accurate location (within 200 m)…",
  );
  await expect(page.getByRole("region", { name: "Audio player" })).toBeHidden();
});

test("the compass turns GPS off and on", async ({ page, context }) => {
  await context.setGeolocation(START);
  await begin(page);
  const compass = map(page).getByRole("button", {
    name: "GPS automatic playback",
  });
  await expect(compass).toHaveAttribute("aria-pressed", "true");
  await compass.click();
  await expect(compass).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#gps-status")).toHaveText(/^GPS is off\./);
  await compass.click();
  await expect(compass).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#gps-status")).toHaveText(/^GPS on\./);
});
