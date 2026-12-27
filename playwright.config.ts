import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const MOCK_PORT = 3199;

/**
 * Browser smoke tests against the production build.
 *
 * They drive the built app because every UI bug found so far — a double
 * discard, a broken phone grid, an invisible suit mark — showed up only in a
 * real browser. Run `npm run build` first; the server here is `next start`,
 * in front of a stand-in for Upstash backed by a real redis-server, so each
 * table provisions its database and saves its progress as production does.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  // The stand-in keeps a fixed number of databases and hands the oldest out
  // again, so tables from many tests at once would take each other's.
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: `node scripts/mock-upstash.mjs --port ${MOCK_PORT}`,
      url: `http://127.0.0.1:${MOCK_PORT}/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: `npm run start -- -p ${PORT}`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      env: {
        UPSTASH_START_REDIS_URL: `http://127.0.0.1:${MOCK_PORT}/start-redis`,
        UPSTASH_REDIS_REST_URL: `http://127.0.0.1:${MOCK_PORT}/db/15`,
        UPSTASH_REDIS_REST_TOKEN: "regular",
        TABLE_SECRET: "browser-tests-only",
        // Every test sets a table up from the same address.
        MAHJONG_RATE_LIMIT: "50",
      },
    },
  ],
});
