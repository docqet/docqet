import { defineConfig, devices } from "@playwright/test";

/*
 * The end-to-end tests over HTTP, in tests/e2e: `docqet ui` on the
 * hotel-bookings example, through its API and its pages. It reads the
 * example's hand-written .docqet/state.json and never indexes it. The pages
 * are the UI embedded when the command is built, so build it into ui/dist
 * first: `make test-e2e` does.
 */
export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: "http://127.0.0.1:4100", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "go run ./cmd/docqet -C examples/hotel-bookings ui",
    url: "http://127.0.0.1:4100/api/v1/readyz",
    timeout: 120_000,
  },
});
