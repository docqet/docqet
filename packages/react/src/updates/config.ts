import type { CSSProperties, ReactNode } from "react";

export type UpdateKind = "new" | "improved" | "fixed";

/* The panel's look, for an app to make its own. Each is a CSS variable too, as `--updates-accent`, on `.upd`. */
export type UpdatesTheme = Partial<
  Record<
    | "accent"
    | "onAccent"
    | "ink"
    | "muted"
    | "line"
    | "edge"
    | "card"
    | "ground"
    | "soft"
    | "new"
    | "newSoft"
    | "improved"
    | "improvedSoft"
    | "fixed"
    | "fixedSoft"
    | "radius"
    | "shadow"
    | "font",
    string
  >
>;

export const themeStyle = (theme: UpdatesTheme = {}) =>
  Object.fromEntries(Object.entries(theme).map(([k, v]) => [`--updates-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, v])) as CSSProperties;

const updates = (n: number) => (n === 1 ? "1 update" : `${n} updates`);

/* Every word the panel says, for an app to reword or translate. */
export const DEFAULT_TEXT = {
  title: "What’s new",
  new: "New",
  improved: "Improved",
  fixed: "Fixed",
  updates: "Updates",
  releases: "Releases",
  show: "Show",
  unread: (n: number) => `${n} unread`,
  /* What a button's count says to a screen reader. */
  buttonUnread: (title: string, n: number) => `${title}, ${n} unread`,
  /* On a button beside the part of the app an update is about. */
  see: (kind: string) => `${kind}. See what’s changed`,
  since: (n: number) => `${n} since you were last here`,
  /* The same, for someone who's never opened it. */
  sinceFirst: (n: number) => `${n} you haven’t read`,
  readRest: "You’ve read the rest",
  asked: "You asked for this",
  releaseWith: (n: number) => `Release with ${updates(n)}`,
  releaseOn: (day: string, n: number) => `${day}, ${updates(n)}`,
  more: (n: number) => `and ${n} more`,
  newest: "Newest",
  earlierIn: (year: string) => `Earlier in ${year}`,
  today: "Today",
  yesterday: "Yesterday",
  zone: (name: string) => `${name}, where you are`,
  earlier: "Show earlier",
  everything: "See everything new",
  empty: "Nothing new yet",
  emptyMore: "When something changes, you’ll read about it here.",
  loading: "Loading…",
  failed: "We couldn’t load this",
  failedMore: "Check your connection, then try again.",
  retry: "Try again",
  feedbackAsk: "Something to say about these?",
  feedback: "Give feedback",
  close: "Close",
};
export type UpdatesText = typeof DEFAULT_TEXT;

export type UpdatesConfig = {
  /* The Docqet server, such as "https://docqet.example.com". */
  url: string;
  /* The app's key, from the server's configuration file. It's public, and lets anyone who has it read what's published for the app. */
  appKey: string;
  /* The project the app is, by its ID, and the product it's in. A project in no product is one of its own. */
  project: string;
  product?: string;
  /* The app's name and logo, at the top of the panel. */
  app?: string;
  logo?: ReactNode;
  /* Opens the app's own way to give feedback, which the panel then offers. It's given the update's ID when one is open on its own. */
  onFeedback?: (update?: string) => void;
  theme?: UpdatesTheme;
  /* Light by default. "auto" follows the device. */
  colorScheme?: "light" | "dark" | "auto";
  /* The language dates are written in, such as "en-GB". The browser's by default. */
  locale?: string;
  text?: Partial<UpdatesText>;
};
