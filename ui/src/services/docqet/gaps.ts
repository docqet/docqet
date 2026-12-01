import { getAll, productPath, type Showing } from "./client";
import type { AffectedResource, DecisionResource, DocResource, PlaceResource, RiskResource, ScoredGapResource } from "./shared";

export type { RiskOnResource, RiskResource } from "./shared";

/* A gap, a doc of its own: its kind, the docs it's on, as references, its ratings and risk, what it affects, and the open decisions affecting it. */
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
  decisions: DecisionResource[];
  /* With `for`: its score on the capabilities that names. */
  within: ScoredGapResource | null;
};

/*
 * The gaps showing, or, with `for`, those on the capabilities it names, each
 * scored there. `sort: "risk"` puts the riskiest first.
 */
export const listGaps = (showing: Showing, options: { for?: string; sort?: "risk" } = {}, signal?: AbortSignal) =>
  getAll<GapResource>(productPath(showing, "/gaps", { for: options.for ?? "", sort: options.sort ?? "" }), signal);
