import { defineConfig } from "@playwright/test";

/*
 * The end-to-end tests over HTTP, in tests/e2e: `docqet ui` on the
 * hotel-bookings example, one API endpoint's happy path a test, with no
 * browser. It reads the example's hand-written .docqet/state.json and never
 * indexes it.
 */
export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: "http://127.0.0.1:4100" },
  webServer: {
    command: "go run ./cmd/docqet -C examples/hotel-bookings ui",
    url: "http://127.0.0.1:4100/api/v1/readyz",
    timeout: 120_000,
  },
});
