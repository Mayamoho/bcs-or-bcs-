import { defineConfig, devices } from "@playwright/test";

// End-to-end tests: a real browser uses the running app like a learner or admin does.
// Start the API and the web app first, see README.
const address = process.env.E2E_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true, // each test creates its own learner, so tests cannot disturb each other
  workers: 2, // each worker is a whole browser; more of them fill the memory of a small laptop
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "line",
  use: {
    baseURL: address,
    // The app speaks Bangla first. Most tests read the English texts, some switch the language.
    storageState: { cookies: [], origins: [{ origin: address, localStorage: [{ name: "bcs-lang", value: "en" }] }] },
    channel: process.env.E2E_CHANNEL, // "msedge" uses the installed Edge, empty uses Playwright's Chromium
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"] }, testIgnore: /admin|rules|layout/ },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: /rules/ },
    { name: "rules", use: { ...devices["Desktop Chrome"] }, testMatch: /rules/, dependencies: ["phone", "desktop"] },
  ],
});
