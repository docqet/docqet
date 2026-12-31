import { getAll, productPath, type Showing } from "./client";
import type { MaturityResource } from "./shared";

/* Where a project's files can be read at its commit: URL templates, as its docqet.yaml declares them. */
export type SourceResource = { view: string | null; raw: string | null };

/* A project, as a product lists it: the commit it was last applied at and when that was made, its branch, where its files can be read, and its maturity. */
export type ProductProjectResource = {
  id: string;
  name: string;
  product: { id: string; name: string };
  commit: string;
  branch: string;
  source: SourceResource | null;
  indexedAt: string;
  committedAt: string;
  maturity: MaturityResource;
};

/* The product's projects showing. */
export const listProjects = (showing: Showing, signal?: AbortSignal) => getAll<ProductProjectResource>(productPath(showing, "/projects"), signal);
