import { getOne } from "./client";

/* A file in the working tree, as it is now, and whether it changed after the state was indexed, so its places' lines may have moved. */
export type SourceFileResource = { text: string; changed: boolean };

let answered: Promise<boolean> | null = null;

/*
 * Whether the server hands out the working tree's files: `docqet ui` does,
 * and `docqet serve` never does, since it reads no repository. Asked once a
 * page load, and again only if the asking failed.
 */
export function servesFiles(): Promise<boolean> {
  answered ??= fetch("/api/v1/source", { cache: "no-store" }).then(
    (r) => r.status === 204,
    () => {
      answered = null;
      return false;
    },
  );
  return answered;
}

/* A file a place is in, from the working tree, by its path from the project's folder. */
export const getSourceFile = (project: string, file: string, signal?: AbortSignal) =>
  getOne<SourceFileResource>(`/source/${encodeURIComponent(project)}/${file.split("/").map(encodeURIComponent).join("/")}`, signal);
