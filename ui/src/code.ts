import { useRead, type Read } from "./model";
import { getSourceFile, servesFiles } from "./services/docqet/source";
import { rawURL, readRaw } from "./services/repository";
import type { DocqetState, EvidencePlace, Project } from "./state";

/*
 * The text of a file a place is in, and where it came from: the working
 * tree, as `docqet ui` hands it out, which may have changed since the state
 * was indexed, or the project's repository at its commit, which can't have.
 */
export type CodeFile = { text: string; changed: boolean; from: "working-tree" | "repository" };

/* The project a place is in: the one it names, or the only one showing. */
export const projectOf = (state: DocqetState, place: EvidencePlace): Project | undefined =>
  state.projects.find((p) => p.id === place.project) ?? (state.projects.length === 1 ? state.projects[0] : undefined);

/* Each file read this page load, by project, commit and path, so places in one file read it once. A failed read is let go, so a retry reads again. */
const files = new Map<string, Promise<CodeFile | null>>();

/*
 * A file a place is in: from the working tree when the server hands it out,
 * or else straight from the repository, in the browser, through the
 * project's raw template. Null when there's nowhere to read it from, as for
 * a project whose docqet.yaml declares no raw template. The read is shared
 * by every place in the file, so it isn't cancelled with any one of them.
 */
function readFile(project: Project, file: string): Promise<CodeFile | null> {
  const key = `${project.id}\n${project.commit}\n${file}`;
  let read = files.get(key);
  if (!read) {
    read = (async (): Promise<CodeFile | null> => {
      if (await servesFiles()) return { ...(await getSourceFile(project.id, file)), from: "working-tree" };
      const url = rawURL(project.source, project.commit, file);
      return url ? { text: await readRaw(url), changed: false, from: "repository" } : null;
    })();
    read.catch(() => files.delete(key));
    files.set(key, read);
  }
  return read;
}

/* The file a place is in, read once `active`, such as when its code is opened: `file` is null when there's nowhere to read it from, which isn't a failure. */
export function useCodeFile(state: DocqetState, place: EvidencePlace, active: boolean): Read<{ file: CodeFile | null }> {
  const project = projectOf(state, place);
  return useRead(active && project ? `${project.id}|${project.commit}|${place.file}` : null, async () => ({ file: await readFile(project!, place.file) }));
}
