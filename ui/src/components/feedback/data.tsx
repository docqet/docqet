// docqet:implements capability:view-feedback
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useRead } from "../../model";
import {
  deleteFeedback,
  listFeedback,
  makeFeedbackGroup,
  renameFeedbackGroup,
  updateFeedback,
  type Feedback,
  type FeedbackChange,
  type FeedbackGroup,
} from "../../services/docqet/feedback";
import { getVersion } from "../../services/docqet/version";
import { projectsChosen, refParts, type DocqetState } from "../../state";
import { peekDoc, PEEK_KINDS } from "../peek/summary";
import type { Toast } from "../toasts/Toasts";
import { useSaving, type After } from "../useSaving";
import type { PeekAt } from "../../routes";
import { entriesOf, type Entry } from "./pieces";

/*
 * What users say, read once for every page that shows it, and the changes
 * the team makes to it. Each change is sent, then everything is read again,
 * so what shows is what the server kept, such as a group that ended when its
 * second to last piece left it.
 */
export type FeedbackData = {
  /* Whether the server takes feedback, or null until it says. */
  on: boolean | null;
  product: string;
  /* What's showing, newest first: in the projects showing and, through a narrower scope, about a doc in it. Null until it's read. */
  items: Feedback[] | null;
  /* The same as rows, each group whole, even where some of it isn't showing. */
  entries: Entry[];
  /* Everything in the product. */
  all: Feedback[];
  error: Error | null;
  retry: () => void;
  /* Each gives whether it was kept. A change that wasn't says why in a toast, which offers to try it again. */
  change: (ids: string[], change: Changing, after?: After) => Promise<boolean>;
  /* Puts pieces together: in a new group with a name, or in one there is. */
  group: (ids: string[], into: FeedbackGroup | { name: string }) => Promise<boolean>;
  rename: (group: string, name: string) => Promise<boolean>;
  /* Deletes pieces for good, then says so with `done`. */
  remove: (ids: string[], done: Toast) => Promise<boolean>;
};

/* What to change of each piece, or how to work it out from what the server has. */
export type Changing = FeedbackChange | ((f: Feedback) => FeedbackChange);

const Data = createContext<FeedbackData | null>(null);

export function useFeedback(): FeedbackData {
  const data = useContext(Data);
  if (!data) throw new Error("useFeedback is for what's inside FeedbackProvider");
  return data;
}

/* The doc a reference names, when it's showing. */
export function docAt(state: DocqetState, ref: string): PeekAt | null {
  const { type, id } = refParts(ref);
  if (!(type in PEEK_KINDS)) return null;
  const at = { kind: type as PeekAt["kind"], id };
  return peekDoc(state, at) ? at : null;
}

export function FeedbackProvider({ state, children }: { state: DocqetState; children: ReactNode }) {
  const { product } = state.showing;
  const version = useRead("version", getVersion);
  const on = version.data ? (version.data.feedback ?? false) : null;

  const [changes, setChanges] = useState(0);
  const read = useRead(on ? `feedback|${product}|${changes}` : null, (signal) => listFeedback(product, signal));
  const all = read.data ?? read.previous;
  const save = useSaving(() => setChanges((n) => n + 1));

  const items = useMemo(() => {
    if (!all) return null;
    const { initiative, areas, features, personas } = state.showing;
    const narrowed = Boolean(initiative || areas.length || features.length || personas.length);
    const projects = projectsChosen(state);
    return all.filter((f) => projects.some((p) => p.id === f.project) && (!narrowed || f.docs.some((ref) => docAt(state, ref))));
  }, [all, state]);

  const entries = useMemo(() => entriesOf(all ?? []).filter((e) => e.items.some((f) => items?.includes(f))), [all, items]);

  const change: FeedbackData["change"] = (ids, changing, after) =>
    save(
      async (part) => {
        /* A change worked out from what a piece says now is worked out from what the server has, so it doesn't undo a teammate's. */
        const now = typeof changing === "function" ? await listFeedback(product) : [];
        for (const id of ids) {
          if (typeof changing === "function") {
            const piece = now.find((f) => f.id === id);
            if (piece) await updateFeedback(product, id, changing(piece));
          } else await updateFeedback(product, id, changing);
          part();
        }
      },
      { again: () => void change(ids, changing, after), ...after },
    );

  /* Several grouped at once say so. It's undone by taking them out, so not where that loses a group they were in, or a name it had. */
  const grouped = (ids: string[], into: FeedbackGroup | { name: string }): After => {
    if (ids.length < 2) return {};
    const had = (all ?? []).some((f) => ids.includes(f.id) && f.group);
    const renamed = "id" in into && (all ?? []).some((f) => f.group?.id === into.id && f.group.name !== into.name);
    return {
      done: {
        what: `${ids.length} pieces of feedback grouped`,
        detail: into.name,
        action: had || renamed ? undefined : { label: "Undo", run: () => void change(ids, { group: null }) },
      },
    };
  };

  const data: FeedbackData = {
    on,
    product,
    items,
    entries,
    all: all ?? [],
    error: all ? null : (version.error ?? read.error),
    retry: version.error ? version.retry : read.retry,
    change,
    group: (ids, into) =>
      save(
        async (part) => {
          if (!("id" in into)) return void (await makeFeedbackGroup(product, into.name, ids));
          for (const id of ids) {
            await updateFeedback(product, id, { group: into.id });
            part();
          }
        },
        grouped(ids, into),
      ),
    rename: (group, name) => save(async () => void (await renameFeedbackGroup(product, group, name))),
    remove: (ids, done) =>
      save(
        async (part) => {
          for (const id of ids) {
            await deleteFeedback(product, id);
            part();
          }
        },
        { done },
      ),
  };
  return <Data.Provider value={data}>{children}</Data.Provider>;
}
