// docqet:verifies capability:view-personas
import { expect, test } from "@playwright/test";

/* The personas of the hotel-bookings example, as `docqet ui` serves them. */
const personas = "/api/v1/products/hotel/personas";

test("lists each persona with what serves them and how ready it is", async ({ request }) => {
  const response = await request.get(personas);
  expect(response.status()).toBe(200);
  const maria = (await response.json()).find((p: { id: string }) => p.id === "front-desk-clerk");
  expect(maria).toMatchObject({ name: "Maria", title: "Front desk clerk" });
  expect(maria.capabilities).toContain("room-booking");
  expect(maria.readiness.percent).toEqual(expect.any(Number));
  expect(maria.readiness.steps.length).toBeGreaterThan(0);
});

test("returns one persona", async ({ request }) => {
  const response = await request.get(`${personas}/front-desk-clerk`);
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ id: "front-desk-clerk", name: "Maria", role: "Front desk" });
});

test("shows a persona and the capabilities that serve them", async ({ page }) => {
  await page.goto("/personas");
  await page.getByRole("link", { name: /Maria/ }).first().click();
  await expect(page.getByRole("heading", { name: "Maria", level: 1 })).toBeVisible();
  await page.getByRole("navigation", { name: "Tabs" }).getByRole("link", { name: /Capabilities/ }).click();
  await expect(page.getByText("Book a room").first()).toBeVisible();
});
