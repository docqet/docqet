/* The shapes several of the API's resources share. */

/* A maturity: what its capabilities earn of their levels, what their levels alone would give, and the level its band is named for. */
export type MaturityResource = { percent: number; declared: number; band: string } | null;
export type ExposureResource = {
  score: number | null;
  capabilities: number;
  band: string | null;
  unacceptable: boolean;
  exposedTo: ExposedToResource[];
};
/* What one started capability is exposed to: its share at stake, 0 to 1, that share on risk's scale, and what its level declares, which weighs it in a roll-up's exposure. */
export type ExposedToResource = {
  capability: string;
  open: OpenOnResource[];
  share: number;
  score: number;
  declared: number;
};
/* One gap, by ID, or rated decision on a capability, the other null, with its score, unrounded, the same wherever it shows. */
export type OpenOnResource = { gap: string | null; decision: DecisionResource | null; score: number };
/* A gap's score among some capabilities: whether it shows on any of them, and its risk's score where it shows on a started one, 0 where it doesn't. */
export type ScoredGapResource = { gap: string; shows: boolean; score: number; verdict: string };
export type RiskSummaryResource = {
  score: number | null;
  verdict: string | null;
  counts: Record<string, number>;
  gaps: ScoredGapResource[];
};
/* Each rating's factor in a risk, and what they multiply to, on 0 to 100, unrounded. */
export type FactorsResource = { impact: number; likelihood: number; reach: number; score: number };
/*
 * What's at stake in leaving a gap, or a rated decision, open: from its
 * ratings alone, the same wherever it shows. `on` is every capability it
 * counts on, by ID, and `started` how many of them are started.
 */
export type RiskResource = {
  score: number;
  verdict: string;
  factors: FactorsResource;
  on: string[];
  started: number;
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
/* Something that would raise a readiness: promoting a capability, or every capability in a feature or an area, closing a gap, or answering a decision. */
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
  /* What the capabilities earn of their levels, and what their levels alone would give, unrounded. */
  maturity: number | null;
  declared: number | null;
  /* What's missing from 100, in points, unrounded, null with nothing started: short of GA, outcomes unmet and what's at stake of what they earn. */
  levelsToGo: number | null;
  outcomesUnmet: number | null;
  atStake: number | null;
  /* How many of the outcomes their levels expect are left unmet, by the level that first expects each. */
  unmet: { prototype: number; alpha: number; beta: number; ga: number };
  /* What drags it down most, null with nothing missing. */
  drag: DragResource | null;
  exposure: ExposureResource;
  levels: string[];
  gaps: RiskSummaryResource;
  decisions: DecisionSpreadResource;
  started: number;
  notStarted: string[];
  steps: StepResource[];
  parts: PartResource[];
};
/*
 * What drags a readiness down most: the largest of its three parts, its size
 * in points, and within it what would give back most on its own, by ID, the
 * others null: a capability for short of GA, otherwise a gap or decision.
 */
export type DragResource = {
  part: "levels-to-go" | "outcomes-unmet" | "at-stake";
  points: number;
  capability: string | null;
  gap: string | null;
  decision: string | null;
  givesBack: number;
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
  confusedWith?: { concept: string | null; term: string | null; summary: string }[];
};
export type PlaceResource = { project: string; file: string; line: number; end: number; scope?: string[] };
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
export type AffectedResource = { kind: "outcome" | "rule"; ref: string; quality?: string };
/* A mechanism or a component, which share one shape. */
export type TechnicalResource = DocResource & {
  kind: "mechanism" | "component";
  applies: "project" | "product";
  /* The technical rules it follows, and how it stands on each, by the rule's ID. */
  rules: string[];
  ruleStandings: Record<string, string>;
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
