// docqet:implements capability:view-feedback
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import Alert from "@mui/material/Alert";
import Snackbar from "@mui/material/Snackbar";
import { useRead } from "../../model";
import { refusal } from "../../services/docqet/client";
import {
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
  /* Each gives whether it was kept. A change that wasn't says why, over the page. */
  change: (ids: string[], change: FeedbackChange | ((f: Feedback) => FeedbackChange)) => Promise<boolean>;
  /* Puts pieces together: in a new group with a name, or in one there is. */
  group: (ids: string[], into: FeedbackGroup | { name: string }) => Promise<boolean>;
  rename: (group: string, name: string) => Promise<boolean>;
};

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
  const [failed, setFailed] = useState<string | null>(null);

  const items = useMemo(() => {
    if (!all) return null;
    const { initiative, areas, features, personas } = state.showing;
    const narrowed = Boolean(initiative || areas.length || features.length || personas.length);
    const projects = projectsChosen(state);
    return all.filter((f) => projects.some((p) => p.id === f.project) && (!narrowed || f.docs.some((ref) => docAt(state, ref))));
  }, [all, state]);

  const entries = useMemo(() => entriesOf(all ?? []).filter((e) => e.items.some((f) => items?.includes(f))), [all, items]);

  /* `work` calls `part` as each of several changes is kept, so a failure after that says some of it was. */
  const save = async (work: (part: () => void) => Promise<void>): Promise<boolean> => {
    let kept = true;
    let some = false;
    try {
      await work(() => (some = true));
    } catch (e) {
      kept = false;
      const why = e instanceof Error ? refusal(e) : null;
      const what = some ? "Only some of that was saved." : "That wasn’t saved.";
      setFailed(why ? `${what} The server said: ${why}` : `${what} Check that the server is running, then try again.`);
    }
    setChanges((n) => n + 1);
    return kept;
  };
  const data: FeedbackData = {
    on,
    product,
    items,
    entries,
    all: all ?? [],
    error: all ? null : (version.error ?? read.error),
    retry: version.error ? version.retry : read.retry,
    change: (ids, change) =>
      save(async (part) => {
        /* A change worked out from what a piece says now is worked out from what the server has, so it doesn't undo a teammate's. */
        const now = typeof change === "function" ? await listFeedback(product) : [];
        for (const id of ids) {
          if (typeof change === "function") {
            const piece = now.find((f) => f.id === id);
            if (piece) await updateFeedback(product, id, change(piece));
          } else await updateFeedback(product, id, change);
          part();
        }
      }),
    group: (ids, into) =>
      save(async (part) => {
        if (!("id" in into)) return void (await makeFeedbackGroup(product, into.name, ids));
        for (const id of ids) {
          await updateFeedback(product, id, { group: into.id });
          part();
        }
      }),
    rename: (group, name) => save(async () => void (await renameFeedbackGroup(product, group, name))),
  };
  return (
    <Data.Provider value={data}>
      {children}
      <Snackbar
        open={failed !== null}
        onClose={(_e, reason) => reason !== "clickaway" && setFailed(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert severity="error" variant="filled" onClose={() => setFailed(null)}>
          {failed}
        </Alert>
      </Snackbar>
    </Data.Provider>
  );
}
