import { defineConfig, devices } from "@playwright/test";

// Its own port, and never an existing server: the suite must not test a dev server that
// happens to listen on 3000, nor an export that was built from older code.
const PORT = 3220;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  testIgnore: "a11y.spec.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",
  // The default of 5 s is too short for an assertion that needs the page hydrated: on Windows
  // ARM64 the browsers run as emulated x64, and with six Firefox workers /surah/36 took longer
  // (2 of 48 runs failed with 5 s under ten workers, none with 15 s).
  expect: { timeout: 15_000 },
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    // Every test has a fresh context, so the worker of the production build would install and
    // fill its caches again in each one. No test here checks it; `next dev` removed it as well.
    serviceWorkers: "block",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
    },
  ],
  // The production build, served like Vercel serves it (scripts/serve-export.ts). On `next dev`
  // the first visit to a route compiles it, and Fast Refresh can then reload the page that
  // started the navigation: a click on a search result landed back on an empty /search.
  webServer: {
    command: `npm run build && node --import tsx scripts/serve-export.ts ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: false,
    // The build takes 1-2 minutes; the server is up at once after it.
    timeout: 300000,
  },
});
