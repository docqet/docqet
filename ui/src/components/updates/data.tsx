// docqet:implements capability:view-updates
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useRead } from "../../model";
import { listReleases, listUpdates, type Release, type Update } from "../../services/docqet/updates";
import { getVersion } from "../../services/docqet/version";
import { projectsChosen, type DocqetState } from "../../state";
import { docAt } from "../feedback/data";
import { useSaving } from "../useSaving";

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
  /* Sends a change, and gives whether it was kept. One that wasn't says why, over the page. */
  save: (work: () => Promise<unknown>) => Promise<boolean>;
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
  const { save, notSaved } = useSaving(() => setChanges((n) => n + 1));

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
    save: (work) => save(async () => void (await work())),
  };
  return (
    <Data.Provider value={data}>
      {children}
      {notSaved}
    </Data.Provider>
  );
}
