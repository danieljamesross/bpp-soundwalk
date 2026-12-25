import { defineConfig, devices } from "@playwright/test";

const PORT = 4174;

// Behaviour tests run in each engine. Playwright's "Desktop Safari" and
// iPhone devices use WebKit, the engine Safari is built on; Firefox has no
// mobile emulation, so phones are covered by Chrome and Safari.
const BROWSERS = [
  { name: "chrome", use: devices["Desktop Chrome"] },
  { name: "firefox", use: devices["Desktop Firefox"] },
  { name: "safari", use: devices["Desktop Safari"] },
  { name: "mobile-chrome", use: devices["Pixel 7"] },
  { name: "mobile-safari", use: devices["iPhone 15"] },
];

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Playwright defaults to half the cores, which on GitHub's 3-core macOS
  // runners is a single worker.
  workers: process.env.CI ? 2 : undefined,
  expect: { timeout: process.env.CI ? 15_000 : 5_000 },
  // On CI, a JSON report too, for the results comment (scripts/ci-report.mjs).
  reporter: process.env.CI
    ? [
        ["github"],
        ["list"],
        ["json", { outputFile: "playwright-report/results.json" }],
      ]
    : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [
    // The walk has a phone layout and a two-column layout for wider screens,
    // so check both. Accessibility doesn't vary by engine, so Chrome alone is
    // enough.
    {
      name: "desktop",
      testMatch: "a11y.spec.ts",
      use: devices["Desktop Chrome"],
    },
    {
      name: "phone",
      testMatch: "a11y.spec.ts",
      use: devices["Pixel 7"],
    },
    ...BROWSERS.map((browser) => ({
      ...browser,
      testDir: "tests/browsers",
    })),
  ],
  // Tests run against a fresh build in dist/, as GitHub Pages serves it. The
  // local server supports byte ranges, which Safari needs for audio.
  webServer: {
    command: `node scripts/build.mjs && node scripts/serve.mjs ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
  },
});
