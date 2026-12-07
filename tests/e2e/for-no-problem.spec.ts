// docqet:verifies capability:see-what-is-for-no-problem
import { expect, test } from "@playwright/test";

/* In the hotel-bookings example, the rate calendar is in no feature, so it solves no problem. */

test("counts the capabilities for no problem and filters to them", async ({ page }) => {
  await page.goto("/features");
  const card = page.getByRole("link", { name: /For no problem/ });
  await expect(card).toContainText("1");
  await card.click();
  await expect(page).toHaveURL(/problem=none/);
  await expect(page.getByText("Set nightly rates").first()).toBeVisible();
  await expect(page.getByText("Book a room")).toHaveCount(0);
});

test("notes a capability for no problem beside its name, with both ways out", async ({ page }) => {
  await page.goto("/capabilities/rate-calendar");
  const note = page.getByText("For no problem", { exact: true });
  await expect(note).toBeVisible();
  await note.hover();
  await expect(page.getByRole("tooltip")).toContainText("consider taking it out");
});

test("doesn't note a capability that solves a problem", async ({ page }) => {
  await page.goto("/capabilities/room-booking");
  await expect(page.getByRole("heading", { name: "Book a room", level: 1 })).toBeVisible();
  await expect(page.getByText("For no problem", { exact: true })).toHaveCount(0);
});
