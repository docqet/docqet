import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/* The demo sends feedback to DOCQET_SERVER, or else the server `make run` starts. */
export default defineConfig({
  plugins: [react()],
  define: { __DOCQET_SERVER__: JSON.stringify(process.env.DOCQET_SERVER ?? "http://localhost:8080") },
});
