// docqet:implements capability:view-updates
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useRead } from "../../model";
import { listReleases, listUpdates, takeBackRelease, takeBackUpdate, type Release, type Update } from "../../services/docqet/updates";
import { getVersion } from "../../services/docqet/version";
import { projectsChosen, type DocqetState } from "../../state";
import { docAt } from "../feedback/data";
import type { Toast } from "../toasts/Toasts";
import { useSaving, type After } from "../useSaving";

/*
 * What users have been told has changed, and what's waiting to be told, read
 * once for every page that shows it. Each change is sent, then everything is
 * read again, so what shows is what the server kept.
 */
export type UpdatesData = {
  /* Whether the server keeps updates, or null until it says. */
  on: boolean | null;
  product: string;
  /* What's showing, newest first: in the projects showing and, through a narrower scope, about a doc in it. Null until it's read. */
  items: Update[] | null;
  /* Whether that's as of the last change, so what isn't there isn't on its way. */
  settled: boolean;
  /* Everything in the product. */
  all: Update[];
  releases: Release[];
  error: Error | null;
  retry: () => void;
  /* Sends a change, and gives whether it was kept. One that wasn't says why in a toast, and `part` marks each of several that was. */
  save: (work: (part: () => void) => Promise<unknown>, after?: After) => Promise<boolean>;
  /* The same, for a change with nothing to do after it, so the toast can offer to try it again. */
  act: (work: () => Promise<unknown>, done?: Toast) => Promise<boolean>;
};

const Data = createContext<UpdatesData | null>(null);

export function useUpdates(): UpdatesData {
  const data = useContext(Data);
  if (!data) throw new Error("useUpdates is for what's inside UpdatesProvider");
  return data;
}

/* When it counts from in a list: when it was published, or else drafted. */
export const dateOf = (u: { publishedAt: string | null; createdAt: string }) => u.publishedAt ?? u.createdAt;

export function UpdatesProvider({ state, children }: { state: DocqetState; children: ReactNode }) {
  const { product } = state.showing;
  const version = useRead("version", getVersion);
  const on = version.data ? (version.data.updates ?? false) : null;

  const [changes, setChanges] = useState(0);
  const read = useRead(on ? `updates|${product}|${changes}` : null, async (signal) => {
    const [updates, releases] = await Promise.all([listUpdates(product, signal), listReleases(product, signal)]);
    return { updates, releases };
  });
  const got = read.data ?? read.previous;
  const saving = useSaving(() => setChanges((n) => n + 1));
  const save: UpdatesData["save"] = (work, after) => saving(async (part) => void (await work(part)), after);
  const act: UpdatesData["act"] = (work, done) => save(work, { done, again: () => void act(work, done) });

  const items = useMemo(() => {
    if (!got) return null;
    const { initiative, areas, features, personas } = state.showing;
    const narrowed = Boolean(initiative || areas.length || features.length || personas.length);
    const projects = projectsChosen(state);
    return got.updates.filter((u) => projects.some((p) => p.id === u.project) && (!narrowed || u.docs.some((ref) => docAt(state, ref))));
  }, [got, state]);

  const data: UpdatesData = {
    on,
    product,
    items,
    settled: read.data !== null,
    all: got?.updates ?? [],
    releases: got?.releases ?? [],
    error: got ? null : (version.error ?? read.error),
    retry: version.error ? version.retry : read.retry,
    save,
    act,
  };
  return <Data.Provider value={data}>{children}</Data.Provider>;
}

/* Takes back what users were shown, and what to say when they're shown it, which offers to. */
export function useTakeBack() {
  const { product, act } = useUpdates();
  const update = (id: string, title: string) => act(() => takeBackUpdate(product, id), { what: "Update taken back", detail: title });
  const release = (id: string, name: string) => act(() => takeBackRelease(product, id), { what: "Release taken back", detail: name });
  const shown = (what: string, detail: string, takeBack: () => void): Toast => ({ what, detail, action: { label: "Take back", run: takeBack } });
  return {
    update,
    release,
    /* `id` is read when it's taken back, since a new one has none until it's kept. */
    updateShown: (id: () => string, title: string) => shown("Update published", title, () => void update(id(), title)),
    releaseShown: (id: string, name: string) => shown("Release published", name, () => void release(id, name)),
  };
}
