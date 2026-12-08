// docqet:verifies capability:view-problems
import { expect, test } from "@playwright/test";

/* The problems of the hotel-bookings example, as `docqet ui` serves them. */
const problems = "/api/v1/products/hotel/problems";

type Problem = { id: string; features: unknown[]; capabilities: string[]; readiness: { percent: number | null } };

test("lists each problem with who has it, what solves it and how ready that is", async ({ request }) => {
  const response = await request.get(problems);
  expect(response.status()).toBe(200);
  const list: Problem[] = await response.json();
  const given = list.find((p) => p.id === "room-given-to-two-guests");
  expect(given).toMatchObject({ name: "A guest's room is given to someone else", personas: ["front-desk-clerk"] });
  expect(given?.features).toContainEqual({ feature: "reservations", how: expect.any(String) });
  expect(given?.capabilities).toContain("room-booking");
  expect(given?.readiness.percent).toEqual(expect.any(Number));
  expect(list.find((p) => p.id === "rates-lag-demand")).toMatchObject({ features: [], capabilities: [] });
});

test("returns one problem", async ({ request }) => {
  const response = await request.get(`${problems}/room-given-to-two-guests`);
  expect(response.status()).toBe(200);
  const problem = await response.json();
  expect(problem).toMatchObject({ id: "room-given-to-two-guests", personas: ["front-desk-clerk"] });
  expect(problem.constraints).toContainEqual(expect.objectContaining({ constraint: "one-stay-a-room-a-night" }));
});
