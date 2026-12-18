import { ApiError, getAll, productPath, type Showing } from "./client";
import type { DocResource } from "./shared";

/* An entry, with what it is, what it's within and what uses it. */
export type EntryResource = DocResource & {
  /* The concept that says what kind of thing it is, by ID. */
  is: string | null;
  /* The entry it's within, by ID, and those directly within it. */
  within: string | null;
  parts: string[];
  /* The capabilities that use it directly. */
  capabilities: string[];
};

/* Every entry showing: none from a server that has no entries yet, which doesn't know the address. */
export const listEntries = (showing: Showing, signal?: AbortSignal) =>
  getAll<EntryResource>(productPath(showing, "/entries"), signal).catch((e: unknown): EntryResource[] => {
    if (e instanceof ApiError && e.status === 404) return [];
    throw e;
  });
