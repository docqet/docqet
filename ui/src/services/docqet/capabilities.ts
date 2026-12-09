import { getAll, productPath, type Showing } from "./client";
import type { DecisionResource, DocResource, EvidenceResource, ExposureResource, ReadinessResource, RiskSummaryResource } from "./shared";

/*
 * How a capability stands on one expected outcome of its level. For the one
 * worked out from the rules and constraints it follows, `unheld` is each one
 * a gap says doesn't hold, as `rule:x` or `constraint:y`, with those gaps,
 * by ID, and `gaps` every gap among them; it's empty for any other.
 */
export type OutcomeStandingResource = {
  outcome: string;
  standing: string;
  gaps: string[];
  tradeoffs: string[];
  decisions: DecisionResource[];
  by: string[];
  unheld: { ref: string; gaps: string[] }[];
};
export type CapabilityResource = DocResource & {
  solves: string[];
  /* Those of the problems it solves: whom it serves. */
  personas: string[];
  /* The personas who use it, as it says. */
  usedBy: string[];
  initiatives: string[];
  stability: string;
  feature: string | null;
  /* The rules it follows, and the constraints it follows. */
  rules: string[];
  constraints: string[];
  concepts: string[];
  /* The gaps, tradeoffs and open decisions on it, by ID. */
  gaps: string[];
  tradeoffs: string[];
  decisions: string[];
  builtBy: string[];
  /* The archetypes of the components that list it. */
  archetypes: string[];
  evidence: EvidenceResource;
  readiness: ReadinessResource;
  exposure: ExposureResource;
  risk: RiskSummaryResource;
  open: { decisions: DecisionResource[]; gaps: string[]; technical: { gap: string; on: string }[] };
  /* How it stands on each rule it follows, by the rule's ID, and on each constraint it follows, by the constraint's. */
  ruleStandings: Record<string, string>;
  constraintStandings: Record<string, string>;
  outcomes: OutcomeStandingResource[];
};

export const listCapabilities = (showing: Showing, signal?: AbortSignal) => getAll<CapabilityResource>(productPath(showing, "/capabilities"), signal);
