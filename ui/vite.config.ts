import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/*
 * The UI reads everything from the server's API, under /api/v1. While
 * developing, the dev server passes those requests on to a running server:
 * DOCQET_API, or else the one `make run` starts, on localhost:8080.
 */
const api = process.env.DOCQET_API ?? "http://localhost:8080";

export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": api } },
  preview: { proxy: { "/api": api } },
  /*
   * The UI names its views by path, such as /capabilities/deposits, so its
   * files are at the root of the server, whatever the path showing.
   */
  base: "/",
});
