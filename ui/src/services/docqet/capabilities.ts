import { getAll, productPath, type Showing } from "./client";
import type { DecisionResource, DependencyResource, DocResource, EvidenceResource, ExposureResource, ReadinessResource, RiskSummaryResource } from "./shared";

/* How a capability stands on one expected outcome of its level. */
export type OutcomeStandingResource = {
  outcome: string;
  standing: string;
  gaps: string[];
  tradeoffs: string[];
  decisions: DecisionResource[];
  /* For stable-dependencies, each capability depended on at a lower level. */
  dependencies: DependencyResource[];
  by: string[];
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
  /* The capabilities it depends on, and those that depend on it, by ID. */
  dependsOn: string[];
  dependedOnBy: string[];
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
