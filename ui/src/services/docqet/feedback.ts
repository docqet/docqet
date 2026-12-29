import { apiHref, getAll, send } from "./client";

/*
 * What users of the product's apps and the team say, and the team's sorting of it. It's
 * all here only when the server takes feedback, which its version says.
 */

export type FeedbackType = "issue" | "idea" | "question" | "praise";
export type FeedbackFile = { id: string; name: string; size: number; image: boolean };
export type FeedbackGroup = { id: string; name: string };
export type Feedback = {
  id: string;
  project: string;
  /* Null until someone says which it is. */
  type: FeedbackType | null;
  words: string;
  summary: string;
  page: string;
  address: string;
  user: string;
  /* Whether a user said it, or it's the team's own. */
  from: "user" | "team";
  metadata: { name: string; value: string }[];
  /* The docs it's about, as references, such as `capability:check-out`. */
  docs: string[];
  group: FeedbackGroup | null;
  /* The update it was given about, by its ID. */
  update: string | null;
  closed: boolean;
  files: FeedbackFile[];
  givenAt: string;
};

/* What to change of a piece. Null for its type or group is none. */
export type FeedbackChange = { type?: FeedbackType | null; summary?: string; docs?: string[]; closed?: boolean; group?: string | null };

const under = (product: string, path: string) => `/products/${encodeURIComponent(product)}${path}`;

/* Everything said about a product, newest first. */
export const listFeedback = (product: string, signal?: AbortSignal) => getAll<Feedback>(under(product, "/feedback"), signal);

export const updateFeedback = (product: string, id: string, change: FeedbackChange) =>
  send<Feedback>("PATCH", under(product, `/feedback/${encodeURIComponent(id)}`), {
    ...change,
    ...(change.type === null ? { type: "" } : {}),
    ...(change.group === null ? { group: "" } : {}),
  });

/* Puts two or more pieces together in a new group. */
export const makeFeedbackGroup = (product: string, name: string, feedback: string[]) =>
  send<FeedbackGroup>("POST", under(product, "/feedback-groups"), { name, feedback });

export const renameFeedbackGroup = (product: string, id: string, name: string) =>
  send<FeedbackGroup>("PATCH", under(product, `/feedback-groups/${encodeURIComponent(id)}`), { name });

/* Where a file on a piece is. */
export const feedbackFileHref = (product: string, feedback: string, file: string) =>
  apiHref(under(product, `/feedback/${encodeURIComponent(feedback)}/files/${encodeURIComponent(file)}`));
