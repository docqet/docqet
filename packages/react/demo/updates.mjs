/*
 * Publishes some made-up updates on a Docqet server with the hotel examples
 * on it, so there's something to read: DOCQET_SERVER, or else the one `make
 * run` starts. Each run publishes them all again.
 */
import { deflateSync } from "node:zlib";

const server = process.env.DOCQET_SERVER ?? "http://localhost:8090";

async function call(path, body, type = "application/json") {
  const response = await fetch(`${server}/api/v1/products/hotel/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? {} : { "Content-Type": type },
    body: body === undefined || type !== "application/json" ? body : JSON.stringify(body),
  });
  if (!response.ok) {
    console.error(`${server} said ${response.status}: ${await response.text()}`);
    console.error("It needs FEATURE_UPDATES_ENABLED, and the examples: make run, then make examples.");
    process.exit(1);
  }
  return response.json();
}

/* A plain picture of a bill in two halves, as a PNG. */
function picture() {
  const [w, h] = [640, 360];
  const inside = (x, y, l, t, r, b) => x >= l && x < r && y >= t && y < b;
  const rows = [];
  for (let y = 0; y < h; y++) {
    const row = [0];
    for (let x = 0; x < w; x++) {
      const paper = inside(x, y, 90, 50, 300, 310) || inside(x, y, 340, 50, 550, 310);
      const line = paper && inside((x - 90) % 250, y, 24, 80, 186, 220) && (y - 80) % 34 < 8;
      const total = paper && inside((x - 90) % 250, y, 24, 250, 120, 270);
      row.push(...(total ? [15, 76, 92] : line ? [184, 176, 200] : paper ? [255, 255, 255] : [223, 233, 236]));
    }
    rows.push(Buffer.from(row));
  }
  const chunk = (name, data) => {
    const body = Buffer.concat([Buffer.from(name), data]);
    let crc = ~0;
    for (const byte of body) {
      crc ^= byte;
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(~crc >>> 0, body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 2], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(Buffer.concat(rows))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const draft = (update) => call("updates", { project: "hotel-bookings", body: "", docs: [], answers: [], askedFor: false, commits: [], ...update });

/* What make feedback-samples gave about splitting a bill, if it's there. */
const asked = (await call("feedback").catch(() => []))
  .filter?.((f) => /bill won’t split|pay their own share/.test(f.words ?? ""))
  .slice(0, 5)
  .map((f) => f.id);

const autumn = await call("releases", { project: "hotel-bookings", name: "Autumn release", intro: "Check guests in from anywhere in the lobby." });
await draft({ kind: "new", title: "Check guests in from a tablet", docs: ["feature:reservations"], release: autumn.id });
await draft({ kind: "fixed", title: "Arrivals stay in order when you come back to them", release: autumn.id });
await call(`releases/${autumn.id}/publish`, {});

const winter = await call("releases", { project: "hotel-bookings", name: "Winter release", intro: "Fuller nights, with less to do at the desk." });
const split = await draft({
  kind: "new",
  title: "Split a bill between guests",
  body: "Share a stay between as many guests as you like.\n\n- Split it evenly, or by what each guest had\n- Take a **card** from one and **cash** from another\n\n[See how](https://example.com/split-a-bill)",
  docs: ["capability:check-out"],
  answers: asked ?? [],
  askedFor: !!asked?.length,
  release: winter.id,
});
const bill = await call("objects?project=hotel-bookings&name=bill.png", picture(), "application/octet-stream");
await call(`updates/${split.id}/files`, { objectId: bill.id, description: "A bill in two halves, one for each guest" });
await draft({
  kind: "new",
  title: "Book rooms for a group",
  body: "Hold several rooms under one name, and change them together.",
  docs: ["feature:reservations"],
  release: winter.id,
});
await draft({ kind: "improved", title: "Rooms show as clean sooner", body: "The desk sees it the moment housekeeping marks one.", release: winter.id });
await draft({ kind: "fixed", title: "Bills print from a phone again", docs: ["capability:check-out"], release: winter.id });
await call(`releases/${winter.id}/publish`, {});

for (const update of [
  { kind: "improved", title: "The room calendar opens on today", body: "It used to open on the first of the month." },
  { kind: "fixed", title: "Dinner no longer shows twice after an early check-out", docs: ["capability:check-out"] },
]) {
  const { id } = await draft(update);
  await call(`updates/${id}/publish`, {});
}
await draft({ kind: "new", title: "Keep a waitlist for full nights", body: "Offer the room to whoever’s next when one frees up." });

console.log(`Published 8 updates to ${server}, 6 of them in 2 releases, and drafted one`);
