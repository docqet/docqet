// docqet:verifies capability:view-personas
import { expect, test } from "@playwright/test";

/* The personas of the hotel-bookings example, as `docqet ui` serves them. */
const personas = "/api/v1/products/hotel/personas";

test("lists each persona with what they use and how ready it is", async ({ request }) => {
  const response = await request.get(personas);
  expect(response.status()).toBe(200);
  const all: { id: string; capabilities: string[]; readiness: { percent: number | null; steps: unknown[] } }[] = await response.json();
  const maria = all.find((p) => p.id === "front-desk-clerk")!;
  expect(maria).toMatchObject({ name: "Maria", title: "Front desk clerk" });
  expect(maria.capabilities).toContain("room-booking");
  expect(all.find((p) => p.id === "manager")?.capabilities).toEqual(["rate-calendar"]);
  expect(maria.readiness.percent).toEqual(expect.any(Number));
  expect(maria.readiness.steps.length).toBeGreaterThan(0);
});

test("returns one persona", async ({ request }) => {
  const response = await request.get(`${personas}/front-desk-clerk`);
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ id: "front-desk-clerk", name: "Maria", role: "Front desk" });
});
