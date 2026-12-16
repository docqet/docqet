import { useRead, type Read } from "./model";
import { RawError, rawURL, readRaw } from "./services/repository";
import type { DocqetState, EvidencePlace, Project } from "./state";

/* The text of a file a place is in, from the project's repository at its commit, so it never changes. */
export type CodeFile = { text: string };

/*
 * A file that isn't where it was looked for, which isn't a failure, so
 * trying again won't help: the repository has nothing at its path at the
 * commit, as when the commit isn't pushed or the repository is private.
 */
export type MissingFile = { missing: true };

/* Whether a read failed because there's nothing at the path, rather than because it couldn't be read. */
const notFound = (e: unknown) => e instanceof RawError && e.status === 404;

/* The project a place is in: the one it names, or the only one showing. */
export const projectOf = (state: DocqetState, place: EvidencePlace): Project | undefined =>
  state.projects.find((p) => p.id === place.project) ?? (state.projects.length === 1 ? state.projects[0] : undefined);

/* Each file read this page load, by project, commit and path, so places in one file read it once. A failed read is let go, so a retry reads again. */
const files = new Map<string, Promise<CodeFile | MissingFile | null>>();

/*
 * A file a place is in, straight from the repository, in the browser,
 * through the project's raw template. Null when there's nowhere to read it
 * from, as for a project whose docqet.yaml declares no raw template, and
 * missing when there's nothing at its path. The read is shared by every
 * place in the file, so it isn't cancelled with any one of them.
 */
function readFile(project: Project, file: string): Promise<CodeFile | MissingFile | null> {
  const key = `${project.id}\n${project.commit}\n${file}`;
  let read = files.get(key);
  if (!read) {
    read = (async (): Promise<CodeFile | MissingFile | null> => {
      const url = rawURL(project.source, project.commit, file);
      if (!url) return null;
      try {
        return { text: await readRaw(url) };
      } catch (e) {
        if (notFound(e)) return { missing: true };
        throw e;
      }
    })();
    read.catch(() => files.delete(key));
    files.set(key, read);
  }
  return read;
}

/* The file a place is in, read once `active`, such as when its code is opened: `file` is null when there's nowhere to read it from, and missing when there's nothing there, neither of which is a failure. */
export function useCodeFile(state: DocqetState, place: EvidencePlace, active: boolean): Read<{ file: CodeFile | MissingFile | null }> {
  const project = projectOf(state, place);
  return useRead(active && project ? `${project.id}|${project.commit}|${place.file}` : null, async () => ({ file: await readFile(project!, place.file) }));
}
