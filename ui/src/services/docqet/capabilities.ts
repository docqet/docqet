import { getAll, productPath, type Showing } from "./client";
import type { DecisionResource, DocResource, EvidenceResource, ExposureResource, ReadinessResource, RiskSummaryResource } from "./shared";

/* How a capability stands on one expected outcome of its level. */
export type OutcomeStandingResource = {
  outcome: string;
  standing: string;
  gaps: string[];
  tradeoffs: string[];
  decisions: DecisionResource[];
  by: string[];
};
export type CapabilityResource = DocResource & {
  solves: string[];
  /* Those of the problems it solves. */
  personas: string[];
  initiatives: string[];
  stability: string;
  levels: { project: string; level: string }[];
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
