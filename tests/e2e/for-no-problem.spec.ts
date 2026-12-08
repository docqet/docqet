// docqet:verifies capability:see-what-is-for-no-problem
import { expect, test } from "@playwright/test";

/* In the hotel-bookings example, the rate calendar is in no feature, so it solves no problem. */
const product = "/api/v1/products/hotel";

test("lists each capability with the problems it solves, none for one in no feature", async ({ request }) => {
  const response = await request.get(`${product}/capabilities`);
  expect(response.status()).toBe(200);
  const capabilities: { id: string; solves: string[] }[] = await response.json();
  expect(capabilities.find((c) => c.id === "rate-calendar")).toMatchObject({ feature: null, solves: [] });
  expect(capabilities.find((c) => c.id === "room-booking")?.solves).toContain("room-given-to-two-guests");
});

test("lists each feature with the problems it solves", async ({ request }) => {
  const response = await request.get(`${product}/features`);
  expect(response.status()).toBe(200);
  const reservations = (await response.json()).find((f: { id: string }) => f.id === "reservations");
  expect(reservations.solves).toContainEqual(expect.objectContaining({ problem: "room-given-to-two-guests" }));
});
