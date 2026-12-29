import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const server = process.env.DOCQET_SERVER ?? "http://localhost:8080";

/* The one update the demo shows beside what it's about, found by its title, since each server gives it an ID of its own. */
async function splitTheBill(): Promise<string> {
  const address = `${server}/api/v1/products/hotel/projects/hotel-bookings/updates?key=made-up-front-desk-key`;
  const response = await fetch(address, { headers: { Origin: "http://localhost:5180" } }).catch(() => null);
  if (!response?.ok) return "";
  const { updates } = (await response.json()) as { updates: { id: string; title: string }[] };
  return updates.find((u) => u.title === "Split a bill between guests")?.id ?? "";
}

/* The demo sends feedback to DOCQET_SERVER, or else the server `make run` starts. */
export default defineConfig(async () => ({
  plugins: [react()],
  define: { __DOCQET_SERVER__: JSON.stringify(server), __SPLIT_THE_BILL__: JSON.stringify(await splitTheBill()) },
  /* The updates library beside this one is the demo's too, with the one React. */
  resolve: { dedupe: ["react", "react-dom"] },
  server: { fs: { allow: ["../.."] } },
}));
