// docqet:verifies capability:view-the-rubric capability:peek-at-a-related-doc
import { expect, test } from "@playwright/test";

/*
 * The rubric's qualities and expected outcomes have pages and peeks of their
 * own, as docs do. In the hotel-bookings example, the calendar that needs a
 * mouse is a gap on room booking, at Beta, that affects Beta's usability
 * outcome "It works for everyone it's meant for."
 */

test("shows an expected outcome, built in, with each capability that expects it and where it stands", async ({ page }) => {
  await page.goto("/outcomes/usability/beta/everyone");
  await expect(page.getByRole("heading", { name: "It works for everyone it's meant for.", level: 1 })).toBeVisible();
  await expect(page.getByText("Built into Docqet: the stability rubric.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Usability" }).first()).toBeVisible();
  await page.getByRole("navigation", { name: "Tabs" }).getByRole("link", { name: /Capabilities/ }).click();
  await expect(page.getByText("Book a room").first()).toBeVisible();
  await expect(page.getByText("Not met", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Calendar needs a mouse").first()).toBeVisible();
});

test("shows a quality with each level's outcomes", async ({ page }) => {
  await page.goto("/qualities/usability");
  await expect(page.getByRole("heading", { name: "Usability", level: 1 })).toBeVisible();
  await page.getByRole("navigation", { name: "Tabs" }).getByRole("link", { name: /Outcomes/ }).click();
  await expect(page.getByRole("link", { name: "It works for everyone it's meant for." })).toBeVisible();
});

test("peeks at an outcome a gap falls short of, from the rail", async ({ page }) => {
  await page.goto("/gaps/calendar-needs-a-mouse");
  await page.getByRole("complementary", { name: "Related" }).getByRole("link", { name: /It works for everyone/ }).click();
  const peek = page.getByRole("dialog", { name: /Expected outcome/ });
  await expect(peek).toBeVisible();
  await expect(peek).toContainText("This gap says it isn't met");
  await expect(peek).toContainText("Book a room");
});
