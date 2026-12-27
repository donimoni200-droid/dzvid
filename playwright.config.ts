import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests. Run against a seeded dev server:
 *   DATABASE_URL=… npm run db:deploy && npm run db:seed
 *   npm run dev
 *   npm run e2e
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "on-first-retry",
    locale: "fr-DZ",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
  ],
});
