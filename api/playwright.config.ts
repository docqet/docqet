import { defineConfig } from "@playwright/test";

/*
 * The end-to-end tests over HTTP, in tests/e2e: `docqet serve`, with the
 * hotel-bookings example sent to it by `docqet preview`, one API endpoint's
 * happy path a test, with no browser. The server starts first, with a database
 * of its own, then tests/e2e/setup.ts sends the example.
 */
export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/setup.ts",
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: "http://127.0.0.1:4100" },
  webServer: {
    command: 'go run ./cmd/docqet serve --migrate --port 4100 --database "$(mktemp -d)/docqet.db"',
    url: "http://127.0.0.1:4100/api/v1/readyz",
    timeout: 120_000,
  },
});
