/*
 * Builds small made-up apps with the library as it's published, over the hotel
 * example's docs and the docqet command as it is here, and checks what the
 * people using them would see.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { docqet } from "@docqet/react/stability/vite";
import { build } from "vite";

const library = resolve(import.meta.dirname, "../..");
let dir;

before(() => {
  dir = mkdtempSync(join(tmpdir(), "docqet-react-"));
  const command = join(dir, process.platform === "win32" ? "docqet.exe" : "docqet");
  execFileSync("go", ["build", "-o", command, "./api/cmd/docqet"], { cwd: resolve(library, "../.."), stdio: "inherit" });
  process.env.PATH = dir + delimiter + process.env.PATH;
});

after(() => rmSync(dir, { recursive: true, force: true }));

/* Builds an app whose only file is code, and returns what that exports. */
async function app(code) {
  const outDir = mkdtempSync(join(dir, "app-"));
  const file = "/made-up-app.tsx";
  await build({
    root: library,
    configFile: false,
    logLevel: "silent",
    plugins: [docqet({ root: "../../examples/hotel-bookings" }), { name: "app", resolveId: (id) => (id === file ? id : undefined), load: (id) => (id === file ? code : undefined) }],
    ssr: { noExternal: true },
    build: { ssr: file, outDir, emptyOutDir: false, rollupOptions: { output: { entryFileNames: "app.mjs" } } },
  });
  return import(pathToFileURL(join(outDir, "app.mjs")).href);
}

/* An app with one part, and the HTML someone using it gets. */
async function shown(part, provider = "") {
  const { html } = await app(`
    import { renderToStaticMarkup } from "react-dom/server";
    import levels from "@docqet/react/stability/levels";
    import { StabilityBanner, StabilityMark, StabilityProvider } from "@docqet/react/stability";
    export const html = renderToStaticMarkup(<StabilityProvider levels={levels} ${provider}>${part}</StabilityProvider>);
  `);
  return html;
}

/* docqet:verifies capability:mark-stability-in-an-app */
test("an app has the declared level of every capability that's started", async () => {
  const { default: levels } = await app(`export { default } from "@docqet/react/stability/levels";`);
  assert.deepEqual(levels["capability:group-bookings"], { name: "Book rooms for a group", level: "prototype" });
  assert.equal(levels["capability:cancellations"].level, "alpha");
  assert.equal(levels["capability:room-booking"].level, "beta");
  assert.equal(levels["capability:check-out"].level, "ga");
  assert.equal(levels["capability:waitlist"], undefined, "a draft is left out");
});

/* docqet:verifies capability:mark-stability-in-an-app */
test("naming a capability that isn't declared fails the build", async () => {
  for (const code of [
    `export const of = "capability:group-booking";`,
    `export const accept = "image/*", of = "capability:group-booking"; /* A comment. */`,
    `export const from = "//cdn.example.com", of = "capability:group-booking";`,
  ]) {
    await assert.rejects(app(code), /Docqet has no capability:group-booking\. Did you mean capability:group-bookings\?/, code);
  }
});

/* docqet:verifies capability:mark-stability-in-an-app */
test("a comment names no capability", async () => {
  await app(`
    // Once "capability:long-gone".
    /* And "capability:long-gone" too. */
    export const part = <p>
      {/* <StabilityMark of="capability:long-gone" /> */}
    </p>;
  `);
});

/* docqet:verifies capability:see-stability-in-an-app rule:users-never-know-of-docqet */
test("a mark says how stable a part is, without naming Docqet", async () => {
  const html = await shown(`<StabilityMark of="capability:group-bookings" />`);
  assert.match(html, /Prototype/);
  assert.doesNotMatch(html, /docqet/i);
});

/* docqet:verifies capability:see-stability-in-an-app rule:users-never-know-of-docqet */
test("a banner says what the level means and what to do, without naming Docqet", async () => {
  const html = await shown(`<StabilityBanner of="capability:group-bookings" />`);
  assert.match(html, /Prototype/);
  assert.match(html, /stb-title">[^<]+</);
  assert.match(html, /stb-muted">[^<]+</);
  assert.doesNotMatch(html, /docqet/i);
});

/* docqet:verifies capability:mark-stability-in-an-app */
test("a draft is never marked, and GA only when the app says so", async () => {
  const draft = `<StabilityMark of="capability:waitlist" />`;
  const ga = `<StabilityMark of="capability:check-out" />`;
  assert.equal(await shown(draft, "showGa"), "");
  assert.equal(await shown(ga), "");
  assert.match(await shown(ga, "showGa"), /GA/);
});
