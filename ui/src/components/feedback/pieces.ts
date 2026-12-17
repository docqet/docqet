import type { Feedback, FeedbackGroup, FeedbackType } from "../../services/docqet/feedback";

/* What feedback amounts to: pieces in their groups, how many users it's from, and how it stands, in words. */

/* A row of feedback: a group with its pieces, newest first, or one piece in no group. */
export type Entry = { id: string; group: FeedbackGroup | null; items: Feedback[] };

/* Pieces, newest first, with those in a group together, where its newest is. */
export function entriesOf(items: Feedback[]): Entry[] {
  const entries = new Map<string, Entry>();
  for (const f of items) {
    const id = f.group?.id ?? f.id;
    const entry = entries.get(id);
    if (entry) entry.items.push(f);
    else entries.set(id, { id, group: f.group, items: [f] });
  }
  return [...entries.values()];
}

/*
 * How many users some feedback is from. A user's piece that doesn't say which
 * user counts as one, and the team's own never counts.
 * docqet:implements rule:a-user-counts-once
 */
export const reach = (items: Feedback[]) => new Set(items.filter((f) => f.from === "user").map((f) => (f.user ? `user:${f.user}` : f.id))).size;

/* Who some feedback is from, as in "3 users, and the team". */
export function users(items: Feedback[]): string {
  const n = reach(items);
  if (!n) return "The team";
  return `${n} ${n === 1 ? "user" : "users"}${items.some((f) => f.from === "team") ? ", and the team" : ""}`;
}

export const TYPE_IDS: (FeedbackType | null)[] = ["issue", "idea", "question", "praise", null];

const COUNTED: Record<FeedbackType | "none", [string, string]> = {
  issue: ["issue", "issues"],
  idea: ["idea", "ideas"],
  question: ["question", "questions"],
  praise: ["praise", "praise"],
  none: ["with no type", "with no type"],
};

/* How many of each type, as in "1 issue, 3 ideas". */
export const mix = (items: Feedback[]) =>
  TYPE_IDS.map((t) => ({ t, n: items.filter((f) => f.type === t).length }))
    .filter(({ n }) => n)
    .map(({ t, n }) => `${n} ${COUNTED[t ?? "none"][n === 1 ? 0 : 1]}`)
    .join(", ");

/* A group has no state of its own, so this says how the feedback in it stands. */
export function stands(items: Feedback[]): string {
  const open = items.filter((f) => !f.closed).length;
  if (!open) return "All closed";
  return open === items.length ? "All open" : `${open} of ${items.length} open`;
}

/* A piece on one line: its summary, or else its words, quoted, or, for one that's only files, how many. */
export const titleOf = (f: Feedback) =>
  f.summary || (f.words ? `“${f.words}”` : f.files.length === 1 ? "1 file, with no words" : `${f.files.length} files, with no words`);

/* Where it came from: the page it was given on, by name or else its address, or the team, who added it. */
export function whereOf(f: Feedback): string {
  const page = f.page || f.address;
  if (page) return `On ${page}`;
  return f.from === "team" ? "From the team" : "Passed on by the team";
}

/* Every doc some feedback is about, each once. */
export const docsIn = (items: Feedback[]) => [...new Set(items.flatMap((f) => f.docs))];
