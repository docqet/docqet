import { getAll, productPath, type Showing } from "./client";
import type { AffectedResource, DocResource, PlaceResource, RiskResource, ScoredGapResource } from "./shared";

export type { RiskResource } from "./shared";

/* A gap, a doc of its own: its kind, the docs it's on, as references, its ratings and risk, and what it affects. */
export type GapResource = DocResource & {
  kind: "product" | "technical";
  on: string[];
  affects: string[];
  impact: string;
  likelihood: string;
  reach: string;
  places: PlaceResource[];
  risk: RiskResource;
  affected: AffectedResource[];
  /*
   * Every expected outcome it leaves unmet, on each capability it counts on
   * whose level expects it, by ID. `through` names the rules and constraints
   * it says don't hold there, for the outcome worked out from them, and is
   * empty for an outcome it names itself.
   */
  unmet: { capability: string; outcome: string; through: string[] }[];
  /* With `for`: its score on the capabilities that names. */
  within: ScoredGapResource | null;
};

/*
 * The gaps showing, or, with `for`, those on the capabilities it names, each
 * scored there. `sort: "risk"` puts the riskiest first.
 */
export const listGaps = (showing: Showing, options: { for?: string; sort?: "risk" } = {}, signal?: AbortSignal) =>
  getAll<GapResource>(productPath(showing, "/gaps", { for: options.for ?? "", sort: options.sort ?? "" }), signal);
