import { useEffect, useMemo, useState } from "react";
import { SCOPE_PARAMS } from "./scope";
import type { PageAt } from "./state";

/*
 * Where the reader is, all of it in the address so any view can be linked to
 * and back and forward work. The path says which view, one address for
 * each: a section of the side nav, as `/features`, or a doc's page, as
 * `/capabilities/deposits`. The query says the rest: one of the page's
 * tabs, as `?tab=rules`, a list's filters, and the product, projects and
 * scope showing, as
 * `?product=<id>&project=<id>,<id>&scope=<initiative id>&areas=<id>,<id>`.
 * `/` is the overview.
 *
 * Every link in the app is a plain `<a href="/…">`. The shell catches clicks
 * on them and moves here without reloading, so a link opens in the same tab,
 * and a middle-click or Ctrl/⌘-click still opens a new one.
 */

/* The side nav's sections, in its order, and the guide from the top nav. */
export const SECTIONS = [
  "overview",
  "map",
  "features",
  "personas",
  "problems",
  "initiatives",
  "rules",
  "concepts",
  "entries",
  "technical-rules",
  "mechanisms",
  "components",
  "gaps",
  "decisions",
  "tradeoffs",
  "rubric",
  "findings",
  "feedback",
  "updates",
  "guide",
] as const;
export type Section = (typeof SECTIONS)[number];

/*
 * What can have a page of its own: the docs a project declares, and the
 * stability rubric's qualities and expected outcomes, which are built into
 * Docqet, so every project has them without declaring them.
 */
export type DocKind = Exclude<PageAt["kind"], "gaps"> | "rule" | "gap" | "decision" | "tradeoff" | BuiltInKind;
export type BuiltInKind = "quality" | "outcome";
export const BUILT_IN_KINDS: BuiltInKind[] = ["quality", "outcome"];
export const isBuiltIn = (kind: DocKind): kind is BuiltInKind => (BUILT_IN_KINDS as DocKind[]).includes(kind);
export const DOC_KINDS: DocKind[] = [
  "area",
  "feature",
  "capability",
  "concept",
  "entry",
  "persona",
  "problem",
  "initiative",
  "mechanism",
  "component",
  "rule",
  "gap",
  "decision",
  "tradeoff",
  "quality",
  "outcome",
];

/*
 * A section, or a doc's page. In the guide, `term` is the word whose page it
 * is, as `/guide/gap`, or null on where choosing starts. In feedback, `piece`
 * is the one whose page it is, as `/feedback/<id>`, and in updates, as
 * `/updates/<id>`, or `/updates/new` for one that isn't written yet.
 */
export type Route =
  | { kind: "section"; section: Section; tab: string | null; term?: string | null; piece?: string }
  | { kind: "doc"; doc: DocKind; id: string; tab: string | null };

/*
 * The kinds whose IDs are each project's own: in a product, the server keys
 * them `<project>/<id>`, as `component:hotel-billing/ledger`, and their pages
 * are at `/components/hotel-billing/ledger`. A standalone project's are bare.
 */
export const SCOPED_KINDS: DocKind[] = ["component", "mechanism", "gap", "tradeoff"];

/*
 * Which side-nav section a doc's page is under, so it stays lit there. A
 * rule's is also worked out from its kind, which the address doesn't say:
 * see sectionIn, in state.ts.
 */
export const SECTION_OF_DOC: Record<DocKind, Section> = {
  area: "features",
  feature: "features",
  capability: "features",
  persona: "personas",
  problem: "problems",
  initiative: "initiatives",
  concept: "concepts",
  entry: "entries",
  rule: "rules",
  mechanism: "mechanisms",
  component: "components",
  gap: "gaps",
  decision: "decisions",
  tradeoff: "tradeoffs",
  quality: "rubric",
  outcome: "rubric",
};

/* Each kind's name in an address, as in `/capabilities/deposits`. */
const SEGMENT: Record<DocKind, string> = {
  area: "areas",
  feature: "features",
  capability: "capabilities",
  concept: "concepts",
  entry: "entries",
  persona: "personas",
  problem: "problems",
  initiative: "initiatives",
  mechanism: "mechanisms",
  component: "components",
  rule: "rules",
  gap: "gaps",
  decision: "decisions",
  tradeoff: "tradeoffs",
  quality: "qualities",
  outcome: "outcomes",
};
const KIND_OF_SEGMENT = Object.fromEntries(Object.entries(SEGMENT).map(([k, v]) => [v, k as DocKind])) as Record<string, DocKind>;

export const sectionOf = (route: Route): Section => (route.kind === "section" ? route.section : SECTION_OF_DOC[route.doc]);

/*
 * The two sides of the solution space: what it does, in the business's words,
 * and how it's built, in the code's. Gaps, decisions and tradeoffs are each
 * on one side, as their kind says. Their pages show both, and filter by it
 * as `&kind=product` or `&kind=technical`.
 */
export const SIDES = ["product", "technical"] as const;
export type Side = (typeof SIDES)[number];
export const SIDE_NAMES: Record<Side, string> = { product: "Product", technical: "Technical" };

const OVERVIEW: Route = { kind: "section", section: "overview", tab: null };

/*
 * The view an address names. `/` is the overview, `/<section>` a section, and
 * `/<kind>/<id>` a doc's page, or `/<kind>/<project>/<id>` for a scoped
 * kind's, whose ID in a product is `<project>/<id>`, or
 * `/outcomes/<quality>/<level>/<id>` for an expected outcome, whose ID is
 * its reference less `outcome:`. A kind's name alone,
 * such as `/capabilities`, is the section it's under. Anything else is the
 * overview.
 */
export function routeOf(pathname: string, search: string): Route {
  const params = new URLSearchParams(search);
  /* Older addresses: Steps was Improvements. */
  const tab = params.get("tab") === "improvements" ? "steps" : params.get("tab");
  let parts: string[];
  try {
    parts = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    return OVERVIEW;
  }
  if (!parts.length) return legacyRoute(params, tab) ?? { ...OVERVIEW, tab };
  if (parts.length === 1) {
    const [name] = parts;
    if ((SECTIONS as readonly string[]).includes(name)) return { kind: "section", section: name as Section, tab };
    /* The guide, once the glossary. */
    if (name === "glossary") return { kind: "section", section: "guide", tab };
    /* Concepts, once Language, now the heading over them and Entries. */
    if (name === "language") return { kind: "section", section: "concepts", tab };
    const kind = KIND_OF_SEGMENT[name];
    return kind ? { kind: "section", section: SECTION_OF_DOC[kind], tab } : OVERVIEW;
  }
  /* A word's page in the guide. */
  if (parts[0] === "guide" && parts.length === 2) return { kind: "section", section: "guide", tab, term: parts[1] };
  /* A piece of feedback's page, and a group of it, which is read in a peek over the list (see upgradedHref). */
  if (parts[0] === "feedback" && parts.length === 2) return { kind: "section", section: "feedback", tab, piece: parts[1] };
  if (parts[0] === "feedback" && parts[1] === "groups" && parts.length === 3) return { kind: "section", section: "feedback", tab };
  /* An update's page, and a release, which is read in a peek over the list. */
  if (parts[0] === "updates" && parts.length === 2) return { kind: "section", section: "updates", tab, piece: parts[1] };
  if (parts[0] === "updates" && parts[1] === "releases" && parts.length === 3) return { kind: "section", section: "updates", tab };
  const doc = KIND_OF_SEGMENT[parts[0]];
  if (doc && parts.length === 2) return { kind: "doc", doc, id: parts[1], tab };
  if (doc && parts.length === 3 && SCOPED_KINDS.includes(doc)) return { kind: "doc", doc, id: `${parts[1]}/${parts[2]}`, tab };
  if (doc === "outcome" && parts.length === 4) return { kind: "doc", doc, id: parts.slice(1).join("/"), tab };
  return OVERVIEW;
}

/* The kinds older addresses could name: every one but the rubric's, which had no pages then. */
const LEGACY_KINDS = DOC_KINDS.filter((k) => !isBuiltIn(k));

/* The params older addresses named their view with, all in the query: `?view=features`, `?capability=deposits`. */
const LEGACY_PARAMS = ["view", "domain", "show", ...LEGACY_KINDS];

/*
 * An older address, from when the view was all in the query, such as
 * `?capability=deposits&tab=rules` or `?view=improvements`, as the view it
 * names now, or null when it isn't one. The app replaces it with its path.
 */
function legacyRoute(params: URLSearchParams, tab: string | null): Route | null {
  for (const doc of LEGACY_KINDS) {
    const id = params.get(doc);
    if (id) return { kind: "doc", doc, id, tab };
  }
  const view = params.get("view");
  /* A domain's page, now an area's, and the domains list, now the features'. */
  const domain = params.get("domain");
  if (domain) return { kind: "doc", doc: "area", id: domain, tab };
  if (view === "domains") return { kind: "section", section: "features", tab };
  /* Steps' page, once Improvements, now the overview's. */
  if (view === "improvements") return OVERVIEW;
  /* What's left, and Steps' gaps tab, now the Gaps and Decisions pages; and the map opening on something. */
  if (view === "left") return { kind: "section", section: tab === "decisions" ? "decisions" : "gaps", tab: null };
  if (view === "steps" && tab === "gaps") return { kind: "section", section: "gaps", tab: null };
  /* Decided, now Decisions. */
  if (view === "decided") return { kind: "section", section: "decisions", tab: null };
  if (!view && params.get("show")) return { kind: "section", section: "map", tab };
  /* How it's built, now Mechanisms and Components, its tabs once. */
  if (view === "built") return { kind: "section", section: tab === "components" ? "components" : "mechanisms", tab: null };
  /* The rubric, once a tab of the glossary; and the glossary, now the guide. */
  if (view === "glossary" && tab === "rubric") return { kind: "section", section: "rubric", tab: null };
  if (view === "glossary") return { kind: "section", section: "guide", tab };
  /* Rules, once a tab of Language. */
  if (view === "language" && tab === "rules") return { kind: "section", section: "rules", tab: null };
  if (view === "language") return { kind: "section", section: "concepts", tab };
  if (view === null) return null;
  const section = (SECTIONS as readonly string[]).includes(view) ? (view as Section) : "overview";
  return { kind: "section", section, tab };
}

/*
 * The address an older one, all in the query, now has, keeping the rest of
 * its query, such as the scope and a filter, or null when it isn't an older
 * one.
 */
export function upgradedHref(pathname: string, search: string, hash: string): string | null {
  const params = new URLSearchParams(search);
  /* A quality's or an outcome's own address is the rubric with a peek at it, as it's read over the rubric. */
  const at = routeOf(pathname, search);
  if (at.kind === "doc" && isBuiltIn(at.doc)) {
    params.delete("peek");
    params.append("peek", `${at.doc}:${at.id}`);
    return `${sectionPath("rubric")}?${params}${hash}`;
  }
  /* A group of feedback has no page of its own: it's read in a peek, over the list. */
  const peeked = feedbackAt(pathname);
  if (peeked?.kind === "feedback-group") {
    params.delete("peek");
    params.append("peek", peekRef(peeked));
    return `${sectionPath("feedback")}?${params}${hash}`;
  }
  /* Nor has a release. */
  const release = updateAt(pathname);
  if (release?.kind === "release") {
    params.delete("peek");
    params.append("peek", peekRef(release));
    return `${sectionPath("updates")}?${params}${hash}`;
  }
  /* The glossary, and the guide when it had tabs and every term on one page: the page of the word it was at, or the tab's. */
  if ((pathname === "/glossary" || pathname === "/guide") && (params.has("tab") || hash)) {
    const term = guideTermOf(params.get("tab"), decodeURIComponent(hash.slice(1)));
    params.delete("tab");
    return `${term ? guideTermPath(term) : sectionPath("guide")}${params.size ? `?${params}` : ""}`;
  }
  if (pathname === "/glossary") return `${sectionPath("guide")}${search}`;
  if (pathname === "/language") return `${sectionPath("concepts")}${search}${hash}`;
  if (pathname !== "/" || !LEGACY_PARAMS.some((k) => params.has(k))) return null;
  const route = routeOf(pathname, search);
  const rest = new URLSearchParams(search);
  for (const key of [...LEGACY_PARAMS, "tab"]) if (key !== "show") rest.delete(key);
  if (route.kind !== "section" || route.section !== "map") rest.delete("show");
  if (route.tab) rest.set("tab", route.tab);
  return `${route.kind === "doc" ? docPath(route.doc, route.id) : sectionPath(route.section)}${rest.size ? `?${rest}` : ""}${hash}`;
}

/*
 * A doc's address, such as `/capabilities/deposits`, or, for a scoped kind's
 * ID in a product, such as `hotel-billing/ledger`, `/components/hotel-billing/ledger`:
 * each segment encoded on its own.
 */
const docPath = (doc: DocKind, id: string) =>
  `/${SEGMENT[doc]}/${SCOPED_KINDS.includes(doc) || doc === "outcome" ? id.split("/").map(encodeURIComponent).join("/") : encodeURIComponent(id)}`;

/* A section's address, such as `/gaps`. The overview's is `/`. */
const sectionPath = (section: Section) => (section === "overview" ? "/" : `/${section}`);

/* The product, projects and scope showing now, to carry over to wherever a link goes. */
export function showingParams(search = window.location.search): URLSearchParams {
  const now = new URLSearchParams(search);
  const params = new URLSearchParams();
  for (const key of ["product", "project", ...SCOPE_PARAMS]) {
    const value = now.get(key);
    if (value) params.set(key, value);
  }
  return params;
}

/* An address: a path, then its params, if any, and a place on its page, if named. */
const hrefOf = (path: string, params: URLSearchParams, hash?: string) => `${path}${params.size ? `?${params}` : ""}${hash ? `#${hash}` : ""}`;

/* This page's address with other params. */
export const withParams = (params: URLSearchParams, hash?: string) => hrefOf(window.location.pathname, params, hash);

/* A section, such as `/gaps`, with any extra params it takes, such as a filter. */
export function sectionHref(section: Section, extra: Record<string, string | null | undefined> = {}): string {
  const params = showingParams();
  for (const [key, value] of Object.entries(extra)) if (value) params.set(key, value);
  return hrefOf(sectionPath(section), params);
}

/* A word's page in the guide, such as `/guide/gap`. */
const guideTermPath = (term: string) => `${sectionPath("guide")}/${encodeURIComponent(term)}`;

/* A word's page in the guide, or, for one of its values, as `impact/blocking`, its place on its term's page: `/guide/impact#impact-blocking`. */
export function termHref(ref: string): string {
  const [term, value] = ref.split("/");
  return hrefOf(guideTermPath(term), showingParams(), value ? `${term}-${value}` : undefined);
}

/* Where the guide starts: what to write, if anything. */
export const guideHref = () => sectionHref("guide");

/*
 * The word an older guide address was at: its tab, from when the figures
 * were tabs, or its anchor, from when every word was on one page, as
 * `#gap`, or as the Glossary named it, as `#open-decision`. Null for where
 * choosing starts, or the index of every word.
 */
function guideTermOf(tab: string | null, anchor: string): string | null {
  const moved: Record<string, string> = {
    "problem-space": "problem-docs",
    "solution-product": "product-docs",
    "solution-technical": "technical-docs",
    "open-decision": "decision",
    "product-gap": "product-or-technical",
    "technical-gap": "product-or-technical",
    "exposure-bands": "exposure",
    verdicts: "risk",
    "at-stake": "risk",
    bands: "maturity",
  };
  if (anchor && !anchor.startsWith("category-") && anchor !== "choosing") return moved[anchor] ?? anchor;
  if (tab === "levels") return "maturity";
  return tab && ["maturity", "exposure", "readiness"].includes(tab) ? tab : null;
}

/* A doc's page, such as `/rules/no-double-booking`, at one of its tabs if named. */
export function docHref(doc: DocKind, id: string, tab?: string | null, hash?: string): string {
  const params = showingParams();
  if (tab) params.set("tab", tab);
  return hrefOf(docPath(doc, id), params, hash);
}

/* A piece of feedback's page, such as `/feedback/<id>`. */
export const feedbackHref = (id: string) => hrefOf(`${sectionPath("feedback")}/${encodeURIComponent(id)}`, showingParams());

/* A group of feedback, which opens in a peek. */
export const feedbackGroupHref = (id: string) => hrefOf(`${sectionPath("feedback")}/groups/${encodeURIComponent(id)}`, showingParams());

/* An update's page, such as `/updates/<id>`, where a new one is written at `/updates/new`. */
export const NEW_UPDATE = "new";
export const updateHref = (id: string) => hrefOf(`${sectionPath("updates")}/${encodeURIComponent(id)}`, showingParams());

/* A release, which opens in a peek. */
export const releaseHref = (id: string) => hrefOf(`${sectionPath("updates")}/releases/${encodeURIComponent(id)}`, showingParams());

/* The same address with one param changed, or removed with null, such as a page's tab. */
export function withParam(key: string, value: string | null): string {
  const params = new URLSearchParams(window.location.search);
  if (value === null) params.delete(key);
  else params.set(key, value);
  return withParams(params);
}

const NAVIGATED = "docqet:navigate";

/*
 * Go somewhere in the app without reloading. `replace` swaps the current
 * history entry, for changes back shouldn't step through.
 */
export function navigate(href: string, replace = false) {
  if (replace) window.history.replaceState(null, "", href);
  else window.history.pushState(null, "", href);
  window.dispatchEvent(new Event(NAVIGATED));
}

/* The address's path and query, kept current as the reader moves around. */
export function useLocation(): { pathname: string; search: string } {
  const read = () => `${window.location.pathname}${window.location.search}`;
  const [at, setAt] = useState(read);
  useEffect(() => {
    const update = () => setAt(read());
    window.addEventListener("popstate", update);
    window.addEventListener(NAVIGATED, update);
    return () => {
      window.removeEventListener("popstate", update);
      window.removeEventListener(NAVIGATED, update);
    };
  }, []);
  return useMemo(() => {
    const q = at.indexOf("?");
    return q < 0 ? { pathname: at, search: "" } : { pathname: at.slice(0, q), search: at.slice(q) };
  }, [at]);
}

/* Paths on this server that aren't the app's: its API and the API's docs. */
const NOT_THE_APP = /^\/(api|docs)(\/|$)/;

/*
 * A click on an in-app link, such as `<a href="/gaps">`, moves without
 * reloading, or, on a doc's page, peeks at the doc it names (see `go`).
 * Anything else, such as a link to another site or to the API's docs, one
 * meant for a new tab or a modified click, is left to the browser. A link
 * inside `[data-navigate]`, such as the trail's, always moves; one inside
 * `[data-peek]`, a peek, whose ID it holds, opens the next peek from it.
 */
export function followLink(e: React.MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as HTMLElement).closest?.("a");
  if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
  const href = a.getAttribute("href");
  if (!href || href.startsWith("#")) return;
  const url = new URL(href, window.location.href);
  if (url.origin !== window.location.origin || NOT_THE_APP.test(url.pathname)) return;
  e.preventDefault();
  if (a.closest("[data-navigate]")) navigate(url.pathname + url.search + url.hash);
  else go(url.pathname + url.search + url.hash, a.closest("[data-peek]")?.getAttribute("data-peek") ?? null);
}

/* ——— The peek ——— */

/* A doc to peek at: its kind and ID, as `<kind>:<id>` in the address. */
export type PeekAt = { kind: DocKind; id: string };

/* A piece of feedback to peek at, or a group of it: what users say, which isn't a doc. */
export type FeedbackAt = { kind: "feedback" | "feedback-group"; id: string };
/* An update to peek at, or a release: what users are told has changed, which isn't a doc either. */
export type UpdateAt = { kind: "update" | "release"; id: string };
export type PanelAt = PeekAt | FeedbackAt | UpdateAt;
export const isFeedback = (at: PanelAt): at is FeedbackAt => at.kind === "feedback" || at.kind === "feedback-group";

export const isUpdate = (at: PanelAt): at is UpdateAt => at.kind === "update" || at.kind === "release";
export const isDoc = (at: PanelAt): at is PeekAt => !isFeedback(at) && !isUpdate(at);

export const peekRef = (at: PanelAt) => `${at.kind}:${at.id}`;
export const samePeek = (a: PanelAt | undefined, b: PanelAt | undefined) => !!a && !!b && a.kind === b.kind && a.id === b.id;

/* The piece or group of feedback a path names, if it names one. */
function feedbackAt(pathname: string): FeedbackAt | null {
  const [section, ...rest] = pathname.split("/").filter(Boolean);
  if (section !== "feedback") return null;
  try {
    if (rest.length === 1) return { kind: "feedback", id: decodeURIComponent(rest[0]) };
    return rest.length === 2 && rest[0] === "groups" ? { kind: "feedback-group", id: decodeURIComponent(rest[1]) } : null;
  } catch {
    return null;
  }
}

/* The update or release a path names, if it names one. */
function updateAt(pathname: string): UpdateAt | null {
  const [section, ...rest] = pathname.split("/").filter(Boolean);
  if (section !== "updates") return null;
  try {
    if (rest.length === 1) return rest[0] === NEW_UPDATE ? null : { kind: "update", id: decodeURIComponent(rest[0]) };
    return rest.length === 2 && rest[0] === "releases" ? { kind: "release", id: decodeURIComponent(rest[1]) } : null;
  } catch {
    return null;
  }
}

function peekOfRef(ref: unknown): PanelAt | null {
  if (typeof ref !== "string") return null;
  const i = ref.indexOf(":");
  const kind = ref.slice(0, i) as DocKind;
  const at = { kind: ref.slice(0, i), id: ref.slice(i + 1) } as PanelAt;
  if (isFeedback(at) || isUpdate(at)) return at;
  return i > 0 && DOC_KINDS.includes(kind) ? { kind, id: ref.slice(i + 1) } : null;
}

/*
 * One peek over a doc's page: what it shows, the last of its path, after
 * the peeks it was opened from, one from another, back to the page, so it
 * can say how it was reached. `id` tells it apart from the others open,
 * however they're ordered. `size` is whether it's minimized, folded into the
 * tray, or maximized, filling the window, as a window is; neither when left
 * out.
 */
export type PeekSize = "min" | "max";
export type PeekPanel = { id: string; path: PanelAt[]; size?: PeekSize };

/* The most peeks a doc's page holds open at once: opening another closes the one longest unused. */
export const MOST_PEEKS = 8;

let panelCount = 0;
const newPanelId = () => `p${Date.now().toString(36)}${(panelCount++).toString(36)}`;

/*
 * The peeks open over a doc's page, the one in front last: the address's
 * `peek`s, as `?peek=gap:no-retries&peek=rule:one-booking`, each what one
 * shows, with the path each was opened through and its size, which this
 * entry of the tab's history keeps, so a reload keeps them. None with all
 * of them closed.
 */
export function panelsOf(search: string): PeekPanel[] {
  const tops = new URLSearchParams(search).getAll("peek").flatMap((ref) => peekOfRef(ref) ?? []);
  const kept = (window.history.state as { panels?: unknown } | null)?.panels;
  const keptPanels = Array.isArray(kept) ? kept : [];
  return tops.map((top, i) => {
    const k = keptPanels[i] as { id?: unknown; path?: unknown; size?: unknown } | undefined;
    const path = Array.isArray(k?.path) ? k.path.flatMap((ref) => peekOfRef(ref) ?? []) : [];
    const size = k?.size === "min" || k?.size === "max" ? k.size : undefined;
    return typeof k?.id === "string" && samePeek(path.at(-1), top) ? { id: k.id, path, size } : { id: `p${i}:${peekRef(top)}`, path: [top] };
  });
}

/*
 * The peeks open over the page, kept current as they open, close, move to
 * the front and change size, which changes only what the tab's history
 * keeps, not always the address.
 */
export function usePanels(): PeekPanel[] {
  const { search } = useLocation();
  const [, setChanges] = useState(0);
  useEffect(() => {
    const changed = () => setChanges((n) => n + 1);
    window.addEventListener("popstate", changed);
    window.addEventListener(NAVIGATED, changed);
    return () => {
      window.removeEventListener("popstate", changed);
      window.removeEventListener(NAVIGATED, changed);
    };
  }, []);
  return panelsOf(search);
}

/*
 * Opens these peeks over the page, the last in front, closing any left out.
 * Opening the first is a step in the tab's history, so back closes them
 * rather than leaving the page; opening more, bringing one to the front,
 * sizing one and closing one aren't. Closing the last steps back where
 * opening the first stepped forward, and otherwise, as when the page was
 * opened peeking, takes them out of the address.
 */
export function setPanels(panels: PeekPanel[]) {
  const params = new URLSearchParams(window.location.search);
  const kept = (window.history.state ?? {}) as { peeked?: boolean };
  const hash = window.location.hash.slice(1) || undefined;
  const open = params.has("peek");
  params.delete("peek");
  if (!panels.length) {
    if (kept.peeked) return window.history.back();
    window.history.replaceState(null, "", withParams(params, hash));
  } else {
    for (const p of panels) params.append("peek", peekRef(p.path.at(-1)!));
    const state = { panels: panels.map((p) => ({ id: p.id, path: p.path.map(peekRef), size: p.size })), peeked: open ? kept.peeked : true };
    if (open) window.history.replaceState(state, "", withParams(params, hash));
    else window.history.pushState(state, "", withParams(params, hash));
  }
  window.dispatchEvent(new Event(NAVIGATED));
}

/* Brings a peek in front of the others, as clicking it does, and sized as given, restoring a minimized one unless told otherwise. */
export function frontPanel(id: string, size?: PeekSize | null) {
  const panels = panelsOf(window.location.search);
  const panel = panels.find((p) => p.id === id);
  if (!panel) return;
  const next = size === undefined ? (panel.size === "min" ? undefined : panel.size) : (size ?? undefined);
  if (panel === panels.at(-1) && next === panel.size) return;
  setPanels([...panels.filter((p) => p !== panel), { ...panel, size: next }]);
}

/* Minimizes a peek into the tray, the others staying as they are. */
export function minimizePanel(id: string) {
  const panels = panelsOf(window.location.search);
  const panel = panels.find((p) => p.id === id);
  if (panel) setPanels([{ ...panel, size: "min" }, ...panels.filter((p) => p !== panel)]);
}

/*
 * Opens a peek at the last of `path`, reached through the rest: in front of
 * the others, or, when one already shows it, brings that one forward,
 * restored if it was minimized.
 */
export function openPeek(path: PanelAt[]) {
  const at = path.at(-1);
  if (!at) return;
  const panels = panelsOf(window.location.search);
  const showing = panels.find((p) => samePeek(p.path.at(-1), at));
  if (showing) return setPanels([...panels.filter((p) => p !== showing), { ...showing, size: showing.size === "min" ? undefined : showing.size }]);
  setPanels([...panels, { id: newPanelId(), path }].slice(-MOST_PEEKS));
}

/*
 * What a link would peek at, or null where it would move: only where links
 * peek, and only to another doc, never this page's own, as one of its tabs,
 * or to feedback or an update. From the list of feedback or updates itself,
 * as opposed to a peek over it, `from`, one opens its page, as a row of any
 * list does.
 */
function peekTarget(href: string, from: string | null): PanelAt | null {
  const here = routeOf(window.location.pathname, window.location.search);
  if (!peeksOn(here)) return null;
  const url = new URL(href, window.location.href);
  const said = feedbackAt(url.pathname) ?? updateAt(url.pathname);
  if (said) {
    const listed = here.kind === "section" && here.section === (isUpdate(said) ? "updates" : "feedback") && !here.piece && !from;
    const itself = here.kind === "section" && here.piece === said.id;
    return (said.kind === "feedback" || said.kind === "update") && (listed || itself) ? null : said;
  }
  const to = routeOf(url.pathname, url.search);
  if (to.kind !== "doc" || (here.kind === "doc" && to.doc === here.doc && to.id === here.id)) return null;
  return { kind: to.doc, id: to.id };
}

/*
 * Whether links on a view peek: on a doc's page; on the overview, so a
 * figure stays in view while what it names is looked at; on the stability
 * rubric, whose qualities and outcomes are read in peeks over it rather than
 * on pages of their own; and on feedback and updates, so each stays in view
 * while the docs it's about, and its groups or releases, are looked at.
 */
export const peeksOn = (route: Route) => route.kind === "doc" || ["rubric", "overview", "feedback", "updates"].includes(route.section);

/*
 * Where a link to a doc goes. On a doc's page, the overview or the rubric, it peeks at it, so the page
 * stays as the reader left it and leaving is their choice: a peek of its
 * own, beside any already open, which, opened from inside a peek, `from`,
 * keeps the path from the page through that one, to say how it was reached.
 * A link in a peek to the doc it shows goes to its page. Anywhere else, and
 * to anything that isn't a doc, it moves.
 */
export function go(href: string, from: string | null = null) {
  const at = peekTarget(href, from);
  if (!at) return navigate(href);
  const panel = from ? panelsOf(window.location.search).find((p) => p.id === from) : undefined;
  if (!panel) return openPeek([at]);
  if (samePeek(panel.path.at(-1), at)) return navigate(href);
  const loop = panel.path.findIndex((p) => samePeek(p, at));
  openPeek(loop >= 0 ? panel.path.slice(0, loop + 1) : [...panel.path, at]);
}

/* A param in the address, such as a filter. */
export const param = (key: string) => new URLSearchParams(window.location.search).get(key);
