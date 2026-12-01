import { getAll, productPath, type Showing } from "./client";
import type { DocResource, FiguresResource } from "./shared";

/* A problem, with the personas who have it, the capabilities that solve it, and their figures. */
export type ProblemResource = DocResource &
  FiguresResource & {
    personas: string[];
    capabilities: string[];
    /* The constraints it's subject to, each with what, solving it, keeps to it, as references: none means no part of its solution says it does. */
    constraints: { constraint: string; keptBy: string[]; unaddressed: boolean }[];
    /* The open decisions on it, by ID. */
    decisions: string[];
  };

export const listProblems = (showing: Showing, signal?: AbortSignal) => getAll<ProblemResource>(productPath(showing, "/problems"), signal);
