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
 * Where a page sits is the address's, the same for everyone. How the reader
 * got there is theirs alone, so it isn't in the address: it's the journey,
 * kept with each entry of the tab's history (see `navigate`).
 *
 * Every link in the app is a plain `<a href="/…">`. The shell catches clicks
 * on them and moves here without reloading, so a link opens in the same tab,
 * and a middle-click or Ctrl/⌘-click still opens a new one.
 */

/* The side nav's sections, in its order, and the rubric and glossary from the top nav. */
export const SECTIONS = [
  "overview",
  "map",
  "features",
  "personas",
  "problems",
  "constraints",
  "initiatives",
  "rules",
  "language",
  "mechanisms",
  "components",
  "steps",
  "gaps",
  "decisions",
  "tradeoffs",
  "findings",
  "rubric",
  "glossary",
] as const;
export type Section = (typeof SECTIONS)[number];

/* What can have a page of its own. */
export type DocKind = Exclude<PageAt["kind"], "gaps"> | "rule" | "gap" | "decision" | "tradeoff";
export const DOC_KINDS: DocKind[] = [
  "area",
  "feature",
  "capability",
  "concept",
  "persona",
  "problem",
  "constraint",
  "initiative",
  "mechanism",
  "component",
  "rule",
  "gap",
  "decision",
  "tradeoff",
];

/* A section, or a doc's page. */
export type Route = { kind: "section"; section: Section; tab: string | null } | { kind: "doc"; doc: DocKind; id: string; tab: string | null };

/* Which side-nav section a doc's page is under, so it stays lit there. */
export const SECTION_OF_DOC: Record<DocKind, Section> = {
  area: "features",
  feature: "features",
  capability: "features",
  persona: "personas",
  problem: "problems",
  constraint: "constraints",
  initiative: "initiatives",
  concept: "language",
  rule: "rules",
  mechanism: "mechanisms",
  component: "components",
  gap: "gaps",
  decision: "decisions",
  tradeoff: "tradeoffs",
};

/* Each kind's name in an address, as in `/capabilities/deposits`. */
const SEGMENT: Record<DocKind, string> = {
  area: "areas",
  feature: "features",
  capability: "capabilities",
  concept: "concepts",
  persona: "personas",
  problem: "problems",
  constraint: "constraints",
  initiative: "initiatives",
  mechanism: "mechanisms",
  component: "components",
  rule: "rules",
  gap: "gaps",
  decision: "decisions",
  tradeoff: "tradeoffs",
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
 * `/<kind>/<id>` a doc's page. A kind's name alone, such as `/capabilities`,
 * is the section it's under. Anything else is the overview.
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
    const kind = KIND_OF_SEGMENT[name];
    return kind ? { kind: "section", section: SECTION_OF_DOC[kind], tab } : OVERVIEW;
  }
  const doc = parts.length === 2 ? KIND_OF_SEGMENT[parts[0]] : undefined;
  return doc ? { kind: "doc", doc, id: parts[1], tab } : OVERVIEW;
}

/* The params older addresses named their view with, all in the query: `?view=features`, `?capability=deposits`. */
const LEGACY_PARAMS = ["view", "domain", "show", ...DOC_KINDS];

/*
 * An older address, from when the view was all in the query, such as
 * `?capability=deposits&tab=rules` or `?view=improvements`, as the view it
 * names now, or null when it isn't one. The app replaces it with its path.
 */
function legacyRoute(params: URLSearchParams, tab: string | null): Route | null {
  for (const doc of DOC_KINDS) {
    const id = params.get(doc);
    if (id) return { kind: "doc", doc, id, tab };
  }
  const view = params.get("view");
  /* A domain's page, now an area's, and the domains list, now the features'. */
  const domain = params.get("domain");
  if (domain) return { kind: "doc", doc: "area", id: domain, tab };
  if (view === "domains") return { kind: "section", section: "features", tab };
  /* Steps' page, once Improvements. */
  if (view === "improvements") return { kind: "section", section: "steps", tab };
  /* What's left, and Steps' gaps tab, now the Gaps page; and the map opening on something. */
  if (view === "left") return tab === "decisions" ? { kind: "section", section: "steps", tab: null } : { kind: "section", section: "gaps", tab: null };
  if (view === "steps" && tab === "gaps") return { kind: "section", section: "gaps", tab: null };
  /* Decided, now Decisions. */
  if (view === "decided") return { kind: "section", section: "decisions", tab: null };
  if (!view && params.get("show")) return { kind: "section", section: "map", tab };
  /* How it's built, now Mechanisms and Components, its tabs once. */
  if (view === "built") return { kind: "section", section: tab === "components" ? "components" : "mechanisms", tab: null };
  /* The rubric, once a tab of the glossary. */
  if (view === "glossary" && tab === "rubric") return { kind: "section", section: "rubric", tab: null };
  /* Rules, once a tab of Language. */
  if (view === "language" && tab === "rules") return { kind: "section", section: "rules", tab: null };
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
  if (pathname !== "/" || !LEGACY_PARAMS.some((k) => params.has(k))) return null;
  const route = routeOf(pathname, search);
  const rest = new URLSearchParams(search);
  for (const key of [...LEGACY_PARAMS, "tab"]) if (key !== "show") rest.delete(key);
  if (route.kind !== "section" || route.section !== "map") rest.delete("show");
  if (route.tab) rest.set("tab", route.tab);
  return `${route.kind === "doc" ? docPath(route.doc, route.id) : sectionPath(route.section)}${rest.size ? `?${rest}` : ""}${hash}`;
}

/* A doc's address, such as `/capabilities/deposits`. */
const docPath = (doc: DocKind, id: string) => `/${SEGMENT[doc]}/${encodeURIComponent(id)}`;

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

/* A doc's page, such as `/rules/no-double-booking`, at one of its tabs if named. */
export function docHref(doc: DocKind, id: string, tab?: string | null, hash?: string): string {
  const params = showingParams();
  if (tab) params.set("tab", tab);
  return hrefOf(docPath(doc, id), params, hash);
}

/* The same address with one param changed, or removed with null, such as a page's tab. */
export function withParam(key: string, value: string | null): string {
  const params = new URLSearchParams(window.location.search);
  if (value === null) params.delete(key);
  else params.set(key, value);
  return withParams(params);
}

const NAVIGATED = "docqet:navigate";

/* A page the reader came through: its address as they left it, with its tab and filters, and its title. */
export type Visit = { href: string; title: string };

/* The most visits a journey keeps. */
const JOURNEY_MAX = 20;

/* The journey to the page showing, as this entry of the tab's history keeps it. */
export function journey(): Visit[] {
  const kept = (window.history.state as { journey?: unknown } | null)?.journey;
  return Array.isArray(kept) ? (kept as Visit[]) : [];
}

const pathnameOf = (href: string) => new URL(href, window.location.href).pathname;

/*
 * Go somewhere in the app without reloading. `replace` swaps the current
 * history entry, for changes back shouldn't step through.
 *
 * Each entry keeps the journey to its page: the pages the reader came
 * through, oldest first. Moving to another page adds the one being left,
 * as it was left, so going back to it returns to the same tab. Going to a
 * page already on the journey cuts it back to there, as a stack does, so it
 * never comes full circle. A change within the page, such as its tab or a
 * filter, isn't a step. Back and forward bring each entry's journey with
 * it, and a reload keeps it. A page opened in a new tab, or from a link,
 * starts with none.
 */
export function navigate(href: string, replace = false) {
  const before = journey();
  const to = pathnameOf(href);
  let next = before;
  if (!replace && to !== window.location.pathname) {
    const back = before.findIndex((v) => pathnameOf(v.href) === to);
    const leaving: Visit = {
      href: `${window.location.pathname}${window.location.search}`,
      title: document.title.replace(/ · Docqet$/, ""),
    };
    next = back >= 0 ? before.slice(0, back) : [...before, leaving].slice(-JOURNEY_MAX);
  }
  if (replace) window.history.replaceState({ journey: next }, "", href);
  else window.history.pushState({ journey: next }, "", href);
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
 * reloading. Anything else, such as a link to another site or to the API's
 * docs, one meant for a new tab or a modified click, is left to the browser.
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
  navigate(url.pathname + url.search + url.hash);
}

/* A param in the address, such as a filter. */
export const param = (key: string) => new URLSearchParams(window.location.search).get(key);
