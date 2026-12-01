import { getAll, productPath, type Showing } from "./client";
import type { DocResource, EvidenceResource, FiguresResource } from "./shared";

/*
 * A constraint, a rule that comes from outside: where it comes from, the
 * capabilities that follow it and how each stands on it, what respects it,
 * every capability it bears on, and their figures.
 */
export type ConstraintResource = DocResource &
  FiguresResource & {
    source: string | null;
    problems: string[];
    /* The capabilities that follow it, by ID, and how each stands on it, by the capability's ID. */
    followers: string[];
    standings: Record<string, string>;
    /* The rules, mechanisms and components that respect it, as references; rules and mechanisms are those among it, by ID. */
    respectedBy: string[];
    /* The gaps that affect it, by ID. */
    gaps: string[];
    /* The places that verify or implement it, as for a rule. */
    evidence: EvidenceResource;
    rules: string[];
    mechanisms: string[];
    /* Every capability it bears on: those that follow it, follow a rule respecting it, or are built on a mechanism or component respecting it. */
    capabilities: string[];
    /* The open decisions on it, by ID. */
    decisions: string[];
  };

export const listConstraints = (showing: Showing, signal?: AbortSignal) => getAll<ConstraintResource>(productPath(showing, "/constraints"), signal);
