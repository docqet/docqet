import { execFileSync } from "node:child_process";

/*
 * Sends the hotel-bookings example to the server playwright.config.ts starts,
 * as `docqet preview` sends any project. It indexes the example in memory, and
 * never writes its hand-written .docqet/state.json.
 */
export default function setup() {
  execFileSync("go", ["run", "./cmd/docqet", "-C", "../examples/hotel-bookings", "preview", "--port", "4100"], { stdio: "inherit" });
}
