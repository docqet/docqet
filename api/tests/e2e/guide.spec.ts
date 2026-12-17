// docqet:verifies capability:look-up-a-docqet-word capability:decide-what-to-write
import { expect, test } from "@playwright/test";

test("returns the guide: every term by category, and how to choose, write and revisit each doc", async ({
  request,
}) => {
  const response = await request.get("/api/v1/guide");
  expect(response.status()).toBe(200);
  const guide = await response.json();
  expect(guide.categories.flatMap((c: { ids: string[] }) => c.ids)).toContain(
    "gap",
  );
  expect(guide.terms.gap).toMatchObject({ id: "gap", name: "Gap" });
  expect(guide.terms.gap.doc.choosing).toContainEqual(
    expect.objectContaining({ instead: "tradeoff" }),
  );
  expect(
    guide.terms.gap.doc.fields.map((f: { name: string }) => f.name),
  ).toContain("impact");
  expect(guide.terms.readiness.doc).toBeUndefined();
});
