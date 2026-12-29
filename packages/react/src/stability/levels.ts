import type { StabilityLevels } from "./config";

/*
 * Stands in for what the Vite plugin makes, so an app's types know what it is.
 * The plugin takes its place, so this runs only in an app without it.
 */
const levels: StabilityLevels = missing();
export default levels;

function missing(): never {
  throw new Error('Nothing read the stability levels. Add docqet() from "@docqet/react/stability/vite" to the plugins in vite.config.ts.');
}
