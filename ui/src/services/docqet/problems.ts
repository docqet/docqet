import { getAll, productPath, type Showing } from "./client";
import type { DocResource, FiguresResource } from "./shared";

/* A problem, with the personas who have it, the features that solve it, the capabilities they rely on, and their figures. */
export type ProblemResource = DocResource &
  FiguresResource & {
    personas: string[];
    /* The features that solve it, each with how, if it says. */
    features: { feature: string; how: string | null }[];
    capabilities: string[];
    /* The constraints it's subject to, each with what, solving it, keeps to it, as references: none means no part of its solution says it does. */
    constraints: { constraint: string; keptBy: string[]; unaddressed: boolean }[];
    /* The open decisions on it, by ID. */
    decisions: string[];
  };

export const listProblems = (showing: Showing, signal?: AbortSignal) => getAll<ProblemResource>(productPath(showing, "/problems"), signal);
