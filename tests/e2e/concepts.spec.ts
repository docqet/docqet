// docqet:verifies capability:view-concepts
import { expect, test } from "@playwright/test";

/* The concepts of the hotel-bookings example, as `docqet ui` serves them. */
const concepts = "/api/v1/products/hotel/concepts";

test("lists each concept with the capabilities that use it and the rules about it", async ({ request }) => {
  const response = await request.get(concepts);
  expect(response.status()).toBe(200);
  const booking = (await response.json()).find((c: { id: string }) => c.id === "booking");
  expect(booking).toMatchObject({ name: "Booking" });
  expect(booking.capabilities).toContain("room-booking");
  expect(booking.rules).toContain("no-double-booking");
});

test("returns one concept", async ({ request }) => {
  const response = await request.get(`${concepts}/booking`);
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ id: "booking", name: "Booking" });
});
