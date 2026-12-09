import { getAll, productPath, type Showing } from "./client";
import type { DocResource, FiguresResource } from "./shared";

export type PersonaResource = DocResource &
  FiguresResource & {
    role: string | null;
    title: string | null;
    image: string | null;
    problems: string[];
    /* The capabilities they use, and the features those are in. */
    capabilities: string[];
    features: string[];
    initiatives: string[];
    /* The open decisions on it, by ID. */
    decisions: string[];
  };

export const listPersonas = (showing: Showing, signal?: AbortSignal) => getAll<PersonaResource>(productPath(showing, "/personas"), signal);
