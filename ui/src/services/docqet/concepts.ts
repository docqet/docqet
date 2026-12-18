import { getAll, productPath, type Showing } from "./client";
import type { DocResource } from "./shared";

/* `entries` are those whose kind it is; an older server leaves them out. */
export type ConceptResource = DocResource & { capabilities: string[]; rules: string[]; entries?: string[] };

export const listConcepts = (showing: Showing, signal?: AbortSignal) => getAll<ConceptResource>(productPath(showing, "/concepts"), signal);
