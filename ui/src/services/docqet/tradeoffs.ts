import { getAll, productPath, type Showing } from "./client";
import type { AffectedResource, DecisionResource, DocResource, PlaceResource } from "./shared";

/* A tradeoff, a doc of its own: its kind, the docs it's on, as references, what was given up for what, and the open decisions affecting it. */
export type TradeoffResource = DocResource & {
  kind: "product" | "technical";
  on: string[];
  affects: string[];
  benefit: string | null;
  drawback: string;
  places: PlaceResource[];
  affected: AffectedResource[];
  decisions: DecisionResource[];
};

export const listTradeoffs = (showing: Showing, signal?: AbortSignal) => getAll<TradeoffResource>(productPath(showing, "/tradeoffs"), signal);
