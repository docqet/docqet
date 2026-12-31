/* Loads the library as an app's bundler would, since that's what it's made for, with the app's own React. */
import { resolve } from "node:path";
import { createServer } from "vite";

export async function load(...modules) {
  const server = await createServer({
    root: resolve(import.meta.dirname, ".."),
    configFile: false,
    logLevel: "silent",
    server: { middlewareMode: true, ws: false },
    optimizeDeps: { noDiscovery: true },
    ssr: { noExternal: ["@docqet/react"] },
  });
  try {
    return await Promise.all(modules.map((m) => server.ssrLoadModule(m)));
  } finally {
    await server.close();
  }
}
