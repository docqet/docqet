import assert from "node:assert/strict";
import { test } from "node:test";
import { load } from "../load.mjs";

const [{ isAddress }, { browserOf, cut, detailsOf, withoutIds }] = await load("/src/feedback/along.ts", "/src/feedback/details.ts");

test("IDs, email addresses and queries are taken out, and what's needed to find the bug isn't", () => {
  for (const [text, want] of [
    ["No bill for maria.h+x@mail.example.com.", "No bill for [email]."],
    ["to=maria%40example.com failed", "to=[email] failed"],
    ["GET /api/stays/4411/bill answered 500", "GET /api/stays/[id]/bill answered 500"],
    ["GET /api/stays/4411?guest=Maria&x=1 answered 404", "GET /api/stays/[id] answered 404"],
    ["https://me:secret@example.com/a#token=abc", "https://example.com/a"],
    ["stay 0b9d1c7e-5a43-4f6e-9b1a-2c3d4e5f6a7b is gone", "stay [id] is gone"],
    ["user_2abCdEfGhIjKlMnOp left", "[id] left"],
    ["order 12345678 is gone", "order [id] is gone"],
    ["Page, /assets/PaymentSummary-D3kd92jx.js:1:204182", "Page, /assets/PaymentSummary-D3kd92jx.js:1:204182"],
    ["/src/pages/Bill.tsx?t=1767139200000:41:7", "/src/pages/Bill.tsx:41:7"],
    ["Cannot read properties of undefined (reading 'total')", "Cannot read properties of undefined (reading 'total')"],
    ["14:02:12 Minified React error #418", "14:02:12 Minified React error #418"],
  ])
    assert.equal(withoutIds(text), want);
});

test("something huge is cleaned quickly", () => {
  const start = performance.now();
  for (const text of ["a", "a1", "a@", "/1", "?a=", "a.", "%40", "-"]) withoutIds(text.repeat(40_000 / text.length));
  assert.ok(performance.now() - start < 2000);
});

test("what an app can't clean is left out", () => {
  Object.defineProperty(globalThis, "navigator", { value: { userAgent: "" }, configurable: true });
  const broken = () => {
    throw new Error("no");
  };
  assert.equal(detailsOf(new Error("Maria"), [], broken).message, "");
  assert.match(detailsOf({ guest: "Maria" }, []).message, /^Something broke/);
});

test("where it broke has only lines of code, in any browser", () => {
  const broke = (stack) => detailsOf(Object.assign(new Error("No bill for maria@example.com"), { stack }), []).stack;
  assert.equal(
    broke("pay@https://desk.example.com/a.js:1:20\n@https://desk.example.com/a.js:2:4\nforEach@[native code]\n"),
    "pay, /a.js:1:20\n/a.js:2:4\nforEach, [native code]",
  );
  assert.equal(broke("Error: No bill for maria@example.com\n    at pay (https://desk.example.com/a.js:1:20)"), "pay, /a.js:1:20");
  assert.equal(broke("Changed: maria@example.com"), "");
});

test("a cut never splits a character", () => assert.equal(cut("ab🏨cd", 4), "ab…"));

test("a browser is named, not described", () => {
  assert.equal(
    browserOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15"),
    "Safari 26 on macOS",
  );
  assert.equal(browserOf("Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0"), "Firefox 140 on Linux");
});

test("only a whole address is one", () => {
  for (const yes of ["maria@example.com", "m.h+x@mail.example.co"]) assert.ok(isAddress(yes), yes);
  for (const no of ["", "maria", "maria@example", "a b@example.com", "Maria <maria@example.com>", "a@b.com, c@d.com", "a..b@example.com", "a@example.com."])
    assert.ok(!isAddress(no), no);
});
