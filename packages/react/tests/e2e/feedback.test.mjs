/*
 * Uses the feedback form in made-up apps, with the library as it's published,
 * and checks what the people using them see, and what's sent to the server.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { JSDOM } from "jsdom";
import { load } from "../load.mjs";

const [{ FeedbackProvider, useFeedback }] = await load("@docqet/react/feedback");

const { window } = new JSDOM("<!doctype html><body></body>", { url: "https://desk.example.com/stays/214?guest=maria", pretendToBeVisual: true });
for (const name of ["window", "document", "HTMLElement", "Node", "FormData", "File"]) globalThis[name] = name === "window" ? window : window[name];
Object.defineProperty(globalThis, "navigator", {
  value: { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36" },
  configurable: true,
});
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { act, createElement: h } = await import("react");
const { createRoot } = await import("react-dom/client");

const body = () => document.body.textContent;
const button = (name) =>
  [...document.querySelectorAll("button")].find(
    (b) => [...b.childNodes].some((n) => n.nodeType === 3 && n.textContent === name) || b.getAttribute("aria-label") === name,
  );
const box = (name) => [...document.querySelectorAll("label")].find((l) => l.textContent === name)?.querySelector("input");
const press = (el) => act(async () => el.click());
const write = (el, text) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(el, text);
    el.dispatchEvent(new window.Event("input", { bubbles: true }));
  });

let sent, root, feedback;
const quiet = { warn: console.warn, error: console.error };

beforeEach(() => {
  sent = [];
  console.warn = console.error = () => {};
  globalThis.fetch = async (url, { body }) => {
    sent.push(JSON.parse(body.get("feedback")));
    return new Response(null, { status: 201 });
  };
});
afterEach(async () => {
  await act(async () => root.unmount());
  Object.assign(console, quiet);
});

const App = () => ((feedback = useFeedback()), null);
/* An app that sends feedback, set up with props. */
async function app(props) {
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await render(props);
}
async function render(props) {
  await act(async () =>
    root.render(h(FeedbackProvider, { url: "https://docqet.example.com", appKey: "k", project: "desk", app: "Front desk", ...props }, h(App))),
  );
}
const open = (options) => act(async () => feedback.open(options));
const crash = () => {
  const error = new TypeError("No total for maria@example.com");
  error.stack = `${error}\n    at BillSummary (https://desk.example.com/assets/checkout-Bq81.js?v=1:1:20418)\n    at Page (https://desk.example.com/assets/checkout-Bq81.js:1:33907)`;
  return error;
};

/* docqet:verifies capability:give-feedback rule:users-never-know-of-docqet rule:only-chosen-details-kept */
test("someone says what they think, and only that and where they were goes", async () => {
  await app({});
  await open();
  assert.equal(button("Send").disabled, true);
  await press(button("Idea"));
  await write(document.querySelector("textarea"), "Split the bill");
  assert.equal(document.querySelectorAll("input[type=checkbox]").length, 0, "an app that chose neither asks about neither");
  assert.doesNotMatch(document.body.innerHTML, /docqet/i);
  await press(button("See what’s sent"));
  assert.doesNotMatch(document.body.innerHTML, /docqet/i);
  await press(button("Back to what you’re writing"));
  await press(button("Send"));
  assert.match(body(), /Thanks, we’ve got it/);
  assert.doesNotMatch(document.body.innerHTML, /docqet/i);
  assert.deepEqual(sent, [{ type: "idea", words: "Split the bill", summary: "", page: "", address: "/stays/214", about: [], user: "", metadata: [] }]);
});

/* docqet:verifies capability:give-feedback rule:emails-and-errors-sent-knowingly capability:take-feedback-in-an-app */
test("after a crash, the error goes with nothing written, and the email only once they say so", async () => {
  await app({ contact: { email: "maria@example.com" }, details: {} });
  console.warn("Couldn’t load %s", "the bill", { guest: "Maria" });
  await open({ error: crash() });
  assert.match(body(), /Tell us what happened/);
  assert.equal(button("Issue"), undefined);
  assert.equal(box("Send the error’s details").checked, true);
  assert.equal(box("You can email me about this").checked, false);
  await press(button("Send"));
  assert.equal(sent[0].type, "issue");
  assert.equal(sent[0].email, undefined);
  assert.equal(sent[0].error.message, "TypeError: No total for [email]");
  assert.equal(sent[0].error.stack, "BillSummary, /assets/checkout-Bq81.js:1:20418\nPage, /assets/checkout-Bq81.js:1:33907");
  assert.equal(sent[0].error.browser, "Chrome 143 on Windows");
  assert.match(sent[0].error.messages[0].text, /^\d\d:\d\d:\d\d Couldn’t load the bill \{…\}$/);

  /* What broke has been sent, so it isn't again. */
  await press(button("Say something else"));
  assert.equal(button("Send").disabled, true);
  await write(document.querySelector("textarea"), "Thanks");
  await press(box("You can email me about this"));
  await press(button("Send"));
  assert.match(body(), /may write to maria@example\.com/);
  assert.deepEqual([sent[1].email, sent[1].canBeEmailed, sent[1].error], ["maria@example.com", true, undefined]);
});

/* docqet:verifies rule:emails-and-errors-sent-knowingly */
test("what they untick isn't sent, and an address that isn't one stops it", async () => {
  await app({ contact: { ticked: true }, details: { ticked: true } });
  await open({ error: crash() });
  await press(box("Send the error’s details"));
  assert.equal(button("Send").disabled, true, "nothing is left to send");
  await write(document.querySelector("textarea"), "It broke");
  await write(document.querySelector("input[type=email]"), "maria");
  await press(button("Send"));
  assert.match(body(), /Check the address/);
  assert.equal(sent.length, 0);
  await press(box("You can email me about this"));
  await press(button("Send"));
  assert.deepEqual([sent[0].words, sent[0].email, sent[0].error], ["It broke", undefined, undefined]);
});

/* docqet:verifies rule:emails-and-errors-sent-knowingly */
test("an app that always sends them says so, and never as if they'd agreed", async () => {
  await app({ contact: { email: "maria@example.com", send: "always" }, details: { send: "always" } });
  await open();
  assert.match(body(), /We’ll also send your email address, maria@example\.com\./);
  await press(button("Issue"));
  assert.match(body(), /We’ll also send your email address, maria@example\.com, and technical details\./);
  assert.equal(document.querySelectorAll("input[type=checkbox]").length, 0);
  await press(button("Idea"));
  await write(document.querySelector("textarea"), "Split the bill");
  await press(button("Send"));
  assert.deepEqual([sent[0].email, sent[0].canBeEmailed, sent[0].error], ["maria@example.com", undefined, undefined], "details only ever go with an issue");
});

/* docqet:verifies rule:emails-and-errors-sent-knowingly */
test("an app that always sends an email it doesn't know asks for it", async () => {
  await app({ contact: { send: "always" } });
  await open();
  assert.equal(box("You can email me about this").checked, false);
  await write(document.querySelector("textarea"), "Split the bill");
  await press(button("Send"));
  assert.equal(sent[0].email, undefined);
});

test("what the app logged for one user never goes with another's", async () => {
  await app({ user: "maria", details: { send: "always" } });
  console.error("Maria’s bill failed");
  await render({ user: "sam", details: { send: "always" } });
  console.error("Sam’s bill failed");
  await open({ error: crash() });
  await press(button("Send"));
  assert.equal(sent[0].error.messages.length, 1);
  assert.match(sent[0].error.messages[0].text, /Sam/);
});

/* docqet:verifies rule:what-goes-with-feedback-can-be-seen capability:choose-what-feedback-captures */
test("everything that goes can be seen first, exactly as it goes", async () => {
  const metadata = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`Fact ${i}`, `value ${i} ${"x".repeat(600)}`]));
  await app({ user: "u-4821", metadata, contact: { email: "maria@example.com" }, details: { clean: (text) => text.replaceAll("Harlow", "[guest]") } });
  for (let i = 0; i < 25; i++) console.error(`Ms Harlow’s bill failed, try ${i}`);
  await open({ page: "Check-out", about: "capability:check-out", update: "up-1", error: crash() });
  await press(button("See what’s sent"));
  assert.match(body(), /Your emailNot sent unless you tick the box/);
  for (const more of [...document.querySelectorAll("button")].filter((b) => b.textContent.startsWith("Show all"))) await press(more);
  const seen = body();
  await press(button("Back to what you’re writing"));
  await press(button("Send"));

  const { type, words, summary, ...along } = sent[0];
  assert.equal(along.error.messages.length, 20);
  const values = (v) => (v && typeof v === "object" ? Object.values(v).flatMap(values) : String(v).split("\n"));
  for (const value of values({ ...along, error: { ...along.error, messages: along.error.messages.map((m) => `${m.level}  ${m.text}`) } }))
    assert.ok(seen.includes(value), `${value} was sent, and wasn’t shown`);
  assert.doesNotMatch(JSON.stringify(sent), /Harlow/);
});
