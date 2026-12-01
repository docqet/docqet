import { getAll, productPath, type Showing } from "./client";
import type { DecisionResource } from "./shared";

/* Every open decision showing, with the docs it's on and its risk, riskiest first: the rated ones by their risk, then the rest. */
export const listDecisions = (showing: Showing, signal?: AbortSignal) => getAll<DecisionResource>(productPath(showing, "/decisions"), signal);
