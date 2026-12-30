import { READINESS_BANDS } from "../../../state";

/*
 * What the map's cards are colored by, one at a time: each shows only its
 * own marks on the canvas and tints each capability by its own. The peek
 * shows all three whichever it is, with this one picked out. A persona's
 * readiness is about the persona, so it always shows on their card.
 */
export type Coloring = "readiness" | "stability" | "risk";
export const COLORINGS: { id: Coloring; label: string; tip: string }[] = [
  {
    id: "readiness",
    label: "Readiness",
    tip: "How ready each capability, feature and area is to rely on: 100% less what's short of GA, outcomes unmet and what's at stake",
  },
  { id: "stability", label: "Maturity", tip: "Each capability's stability level, and each feature's and area's maturity" },
  { id: "risk", label: "Exposure", tip: "What the open gaps on each capability, feature and area put at stake: their exposure" },
];

/* A readiness quarter as the attribute the readiness coloring tints by: "unready", "partial", "viable" or "ready". */
export type ReadinessQuarter = Lowercase<(typeof READINESS_BANDS)[number]["name"]>;
export const quarterId = (band: (typeof READINESS_BANDS)[number]) => band.name.toLowerCase() as ReadinessQuarter;

/*
 * What this browser last colored a product's map by, or readiness. Storage
 * can be unavailable or hold anything, so a failure just means the default.
 */
export function readColoring(product: string): Coloring {
  try {
    const saved = localStorage.getItem(coloringKey(product));
    return COLORINGS.find((c) => c.id === saved)?.id ?? "readiness";
  } catch {
    return "readiness";
  }
}

export function writeColoring(product: string, coloring: Coloring) {
  try {
    localStorage.setItem(coloringKey(product), coloring);
  } catch {
    /* No storage: the choice just won't survive a reload. */
  }
}

const coloringKey = (product: string) => `docqet.coloring:${product}`;
