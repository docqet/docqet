import { useEffect, useSyncExternalStore } from "react";
import { getGuide, type GuideResource, type GuideTerm, type GuideValue } from "./services/docqet/guide";

/*
 * Docqet's guide, for whatever shows what one of its words means: read once
 * a page load, started as the app starts (startGuide, from main.tsx), so a
 * popover rarely has to wait for it. Components take it from useGuide, which
 * says whether it's still loading or failed, and can read it again.
 * docqet:implements capability:look-up-a-docqet-word
 * docqet:tradeoff tradeoff:one-built-in-guide
 */

/* What useGuide gives: the guide once it's read, or that it's loading, or that it failed, with a way to read it again. */
export type GuideRead = { guide: GuideResource | null; failed: boolean; retry: () => void };

let guide: GuideResource | null = null;
let failed = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

/* Reads the guide, unless it's read already. After a failure, reads it again. */
export function startGuide() {
  if (guide) return;
  if (failed) {
    failed = false;
    changed();
  }
  getGuide().then(
    (g) => {
      guide = g;
      changed();
    },
    () => {
      failed = true;
      changed();
    },
  );
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/* One snapshot per state, so useSyncExternalStore sees a change only when there is one. */
let snapshot: GuideRead = { guide, failed, retry: startGuide };
const getSnapshot = () => {
  if (snapshot.guide !== guide || snapshot.failed !== failed) snapshot = { guide, failed, retry: startGuide };
  return snapshot;
};

/* The guide, or null while it loads or once it's failed, as `failed` says. */
export const useGuide = (): GuideRead => useSyncExternalStore(subscribe, getSnapshot);

/*
 * The guide for something that opens, such as a popover: if the last read
 * failed, opening it reads again, so hovering a word later can still show
 * what it means. Only on opening, so a server that's down isn't asked over
 * and over.
 */
export function useGuideOnOpen(): GuideRead {
  useEffect(() => {
    if (getSnapshot().failed) startGuide();
  }, []);
  return useGuide();
}

/* ——— Reading it ——— */

/* A reference to a term, `gap`, or to one of its values, `impact/blocking`. */
export type TermRef = string;

/* A reference's term and value IDs: `impact/blocking` is impact's blocking; `gap` has no value. */
export function parseRef(ref: TermRef): { term: string; value: string | null } {
  const at = ref.indexOf("/");
  return at < 0 ? { term: ref, value: null } : { term: ref.slice(0, at), value: ref.slice(at + 1) };
}

/* What a reference names, in the guide: a term, or one of its values with the term it belongs to. Null where the guide has no such word. */
export type Entry = { ref: TermRef; term: GuideTerm; value: GuideValue | null };
export function entryOf(g: GuideResource, ref: TermRef): Entry | null {
  const { term, value } = parseRef(ref);
  const t = g.terms[term];
  if (!t) return null;
  if (value === null) return { ref, term: t, value: null };
  const v = t.values?.find((x) => x.id === value);
  return v ? { ref, term: t, value: v } : null;
}

/* What an entry says, the same for a term and a value: its name, summary, expanded and example. */
export const wordsOf = (e: Entry) => e.value ?? e.term;

/* What a term or value says, or null while the guide loads or where it doesn't have it. */
export function wordsFor(g: GuideResource | null, ref: TermRef): GuideTerm | GuideValue | null {
  const e = g ? entryOf(g, ref) : null;
  return e ? wordsOf(e) : null;
}

/* A reference's words until the guide gives its name: `open-decision` reads "Open decision", `impact/blocking` "Blocking". */
export function humanize(ref: TermRef): string {
  const { term, value } = parseRef(ref);
  const words = (value ?? term).replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/* A term's name as a word in running text, without the side it names after it: "Product docs · What" reads "product docs". */
export const plainName = (name: string) => name.split(" · ")[0].toLowerCase();

/* Markdown's paragraphs, each list or paragraph on its own. */
export const paragraphs = (markdown: string) =>
  markdown
    .trim()
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

/* Markdown's first paragraph, unless it's a list, and whether anything follows it. */
export function leadOf(markdown: string | undefined): { lead: string | null; more: boolean } {
  const ps = paragraphs(markdown ?? "");
  if (!ps.length) return { lead: null, more: false };
  if (/^(- |\* |\d+\. )/.test(ps[0])) return { lead: null, more: true };
  return { lead: ps[0], more: ps.length > 1 };
}

/* A sentence defining a word from its summary: "Readiness" and "Whether people can…" read "Readiness is whether people can…". */
export const defines = (name: string, summary: string) => `${name} is ${summary.charAt(0).toLowerCase()}${summary.slice(1)}`;

/* A term's or a value's anchor on the Guide page: `impact/blocking` is `impact-blocking`. */
export const anchorOf = (ref: TermRef) => ref.replace("/", "-");
