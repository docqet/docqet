import { getAll, productPath, type Showing } from "./client";
import type { DocResource, FiguresResource } from "./shared";

/* An area, with the rules every feature in it keeps to, its features, those that name it, by name, every capability in them, and the tradeoffs and open decisions on it, by ID. */
export type AreaResource = DocResource &
  FiguresResource & { rules: string[]; features: string[]; capabilities: string[]; tradeoffs: string[]; decisions: string[] };

export const listAreas = (showing: Showing, signal?: AbortSignal) => getAll<AreaResource>(productPath(showing, "/areas"), signal);
