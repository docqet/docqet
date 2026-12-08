/* The shapes several of the API's resources share. */

export type MaturityResource = { percent: number; band: string } | null;
export type ExposureResource = {
  score: number | null;
  capabilities: number;
  band: string | null;
  unacceptable: boolean;
  exposedTo: ExposedToResource[];
};
export type ExposedToResource = {
  capability: string;
  open: OpenOnResource[];
  score: number;
  weight: number;
};
export type OpenOnResource = { gap: string | null; decision: DecisionResource | null; dependency: DependencyResource | null; raw: number; score: number };
/* A capability, by ID, depended on at a lower level than the one depending on it, scored there as a gap is, with a fixed impact and reach. */
export type DependencyResource = { capability: string; stability: string; impact: string; likelihood: string; reach: string; risk: RiskOnResource };
export type ScoredGapResource = { gap: string; capability: string | null; score: number; verdict: string };
export type RiskSummaryResource = {
  score: number | null;
  verdict: string | null;
  counts: Record<string, number>;
  gaps: ScoredGapResource[];
};
/* What a gap, or a rated decision, puts at stake on one capability, and how that's worked out. */
export type RiskOnResource = {
  capability: string;
  impact: number;
  likelihood: number;
  reach: number;
  weight: number;
  claim: boolean;
  claimFactor: number;
  raw: number;
  score: number;
};
export type RiskResource = {
  score: number;
  verdict: string;
  claim: boolean;
  capabilities: number;
  spread: { score: number; capabilities: number }[];
  on: RiskOnResource[];
};
/*
 * An open decision, a doc of its own: its kind, the docs it's on, as
 * references, its question, and its ratings and risk, all null when it isn't
 * rated. Its description is always empty: its question says what it is.
 */
export type DecisionResource = DocResource & {
  kind: "product" | "technical";
  on: string[];
  question: string;
  affects: string[];
  impact: string | null;
  likelihood: string | null;
  reach: string | null;
  risk: RiskResource | null;
  affected: AffectedResource[];
};
/* Something that would raise a readiness: promoting a capability, or every capability in a feature or an area, closing a gap, or answering a rated decision. */
export type StepResource = {
  kind: "promote" | "promote-feature" | "promote-area" | "close" | "answer" | "close-several" | "answer-several";
  capability: string | null;
  from: string | null;
  to: string | null;
  feature: string | null;
  area: string | null;
  gap: string | null;
  decision: DecisionResource | null;
  /* For closing or answering several at once, each on its own. */
  steps: StepResource[] | null;
  capabilities: string[];
  readiness: number;
  maturity: number;
  exposure: number;
  gain: number;
  band: string | null;
};
/* How some open decisions spread across the verdicts: how many rated ones fall in each, and how many aren't rated. */
export type DecisionSpreadResource = { counts: Record<string, number>; unrated: number };
export type ReadinessResource = {
  percent: number | null;
  band: string | null;
  maturity: number | null;
  atStake: number | null;
  exposure: ExposureResource;
  levels: string[];
  gaps: RiskSummaryResource;
  decisions: DecisionSpreadResource;
  started: number;
  notStarted: string[];
  steps: StepResource[];
  parts: PartResource[];
};
/* Somewhere a readiness could rise: an area, feature or capability, or one step, with the steps that would raise it there, each kind rolled up into one. */
export type PartResource = {
  kind: "area" | "feature" | "capability" | "gap" | "decision" | "promotion";
  area: string | null;
  feature: string | null;
  capability: string | null;
  capabilities: string[];
  steps: StepResource[];
};
/* The figures an area, feature, persona or initiative carries. */
export type FiguresResource = { maturity: MaturityResource; readiness: ReadinessResource; exposure: ExposureResource };
/* What one project writes about a doc: its declaration, or another project's contribution to a capability, which has only a body. */
export type WrittenResource = {
  project: string;
  file: string;
  name: string;
  description: string;
  body: string;
  role?: string | null;
  title?: string | null;
  why?: string | null;
  confusedWith?: { concept: string | null; term: string | null; summary: string }[];
};
export type PlaceResource = { project: string; file: string; line: number; end: number };
export type EvidenceResource = { implements: PlaceResource[]; verifies: PlaceResource[] };
/* What every doc has: what its declaration says, its declaring project, and what's written about it, the declaration first, then each contribution. */
export type DocResource = {
  id: string;
  project: string;
  file: string;
  name: string;
  description: string;
  body: string;
  from: WrittenResource[];
};
/* What a gap, tradeoff or decision affects, as the server resolves it: `ref` is a reference, such as `gap:x`, or an outcome's. */
export type AffectedResource = { kind: "outcome" | "rule" | "constraint" | "gap" | "tradeoff"; ref: string; quality?: string };
/* A mechanism or a component, which share one shape. */
export type TechnicalResource = DocResource & {
  kind: "mechanism" | "component";
  applies: "project" | "product";
  /* The constraints it respects. */
  respects: string[];
  /* A component's: the bigger component it's within, the archetype it says it is, and the one it is, its own or its bigger component's. Null for a mechanism. */
  within: string | null;
  is: string | null;
  archetype: string | null;
  /* A component's parts: the components within it. */
  parts: string[];
  capabilities: string[];
  meets: string[];
  /* The gaps, tradeoffs and open decisions on it, by ID. */
  gaps: string[];
  tradeoffs: string[];
  decisions: string[];
  evidence: EvidenceResource;
  risk: RiskSummaryResource;
};
