// docqet:verifies capability:view-problems-at-a-glance
import { expect, test } from "@playwright/test";

/* The hotel-bookings example at a glance, as `docqet ui` serves it. */
const product = "/api/v1/products/hotel";

test("returns the product", async ({ request }) => {
  const response = await request.get(product);
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ id: "hotel", name: "Hotel" });
});

test("returns how ready the product is, its riskiest gaps and what it holds", async ({ request }) => {
  const response = await request.get(`${product}/status`);
  expect(response.status()).toBe(200);
  const status = await response.json();
  expect(status.readiness.percent).toEqual(expect.any(Number));
  expect(status.risk.gaps).toContainEqual(expect.objectContaining({ gap: "hotel-bookings/calendar-needs-a-mouse" }));
  expect(status.counts).toMatchObject({ problems: 8, personas: 3 });
});

test("lists each area with how ready it is", async ({ request }) => {
  const response = await request.get(`${product}/areas`);
  expect(response.status()).toBe(200);
  const stays = (await response.json()).find((a: { id: string }) => a.id === "guest-stays");
  expect(stays).toMatchObject({ name: "Guest stays" });
  expect(stays.readiness.percent).toEqual(expect.any(Number));
});

test("returns one area with its features", async ({ request }) => {
  const response = await request.get(`${product}/areas/guest-stays`);
  expect(response.status()).toBe(200);
  expect((await response.json()).features).toContain("reservations");
});

test("lists each feature with the area it's in", async ({ request }) => {
  const response = await request.get(`${product}/features`);
  expect(response.status()).toBe(200);
  expect(await response.json()).toContainEqual(expect.objectContaining({ id: "reservations", area: "guest-stays" }));
});

test("returns one feature with what it solves and through which capabilities", async ({ request }) => {
  const response = await request.get(`${product}/features/reservations`);
  expect(response.status()).toBe(200);
  expect((await response.json()).solves).toContainEqual(
    expect.objectContaining({ problem: "room-given-to-two-guests", through: ["room-booking"] }),
  );
});

test("lists each capability with how stable it is", async ({ request }) => {
  const response = await request.get(`${product}/capabilities`);
  expect(response.status()).toBe(200);
  expect(await response.json()).toContainEqual(expect.objectContaining({ id: "room-booking", stability: "beta" }));
});

test("returns one capability with its rules and gaps", async ({ request }) => {
  const response = await request.get(`${product}/capabilities/room-booking`);
  expect(response.status()).toBe(200);
  const capability = await response.json();
  expect(capability).toMatchObject({ id: "room-booking", feature: "reservations" });
  expect(capability.rules).toContain("no-double-booking");
  expect(capability.gaps).toContain("hotel-bookings/calendar-needs-a-mouse");
});
