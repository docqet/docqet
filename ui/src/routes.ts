import { useEffect, useState } from "react";
import type { PageAt } from "./state";

/*
 * Where the reader is, all of it in the address so any view can be linked to
 * and back and forward work: a section of the side nav, as `?view=features`,
 * or one doc's page, as `?capability=deposits`, either with `&tab=rules` for
 * one of its tabs. The product, projects and scope showing ride along as
 * `?product=<id>&project=<id>,<id>&scope=<initiative id>&areas=<id>,<id>`.
 * With no view or doc named, it's the overview.
 *
 * Every link in the app is a plain `<a href="?…">`. The shell catches clicks
 * on them and moves here without reloading, so a link opens in the same tab,
 * and a middle-click or Ctrl/⌘-click still opens a new one.
 */

/* The side nav's sections, in its order, and the glossary from the top nav. */
export const SECTIONS = [
  "overview",
  "map",
  "features",
  "personas",
  "problems",
  "constraints",
  "initiatives",
  "language",
  "mechanisms",
  "components",
  "steps",
  "gaps",
  "decisions",
  "tradeoffs",
  "findings",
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

export type Route = { kind: "section"; section: Section; tab: string | null } | { kind: "doc"; doc: DocKind; id: string; tab: string | null };

/* Which side-nav section a doc's page is under, so it stays lit there. */
const SECTION_OF_DOC: Record<DocKind, Section> = {
  area: "features",
  feature: "features",
  capability: "features",
  persona: "personas",
  problem: "problems",
  constraint: "constraints",
  initiative: "initiatives",
  concept: "language",
  rule: "language",
  mechanism: "mechanisms",
  component: "components",
  gap: "gaps",
  decision: "decisions",
  tradeoff: "tradeoffs",
};

export const sectionOf = (route: Route): Section => (route.kind === "section" ? route.section : SECTION_OF_DOC[route.doc]);

/*
 * The two sides of the solution space: what it does, in the business's words,
 * and how it's built, in the code's. Gaps, decisions and tradeoffs are each
 * on one side, by the doc they're on, and their pages show one side at a time
 * as `&kind=product` or `&kind=technical`.
 */
export const SIDES = ["product", "technical"] as const;
export type Side = (typeof SIDES)[number];
export const SIDE_NAMES: Record<Side, string> = { product: "Product", technical: "Technical" };

/* The sections that show one side at a time. */
const SIDED: Section[] = ["gaps", "decisions", "tradeoffs"];

/* The side a kind of doc is on: mechanisms and components are technical, everything else product. */
export const sideOfKind = (kind: string): Side => (kind === "mechanism" || kind === "component" ? "technical" : "product");

/* The side a gap, tradeoff or decision is on, from its ID or key, which starts with the doc it's on. */
export const sideOfRef = (ref: string): Side => sideOfKind(ref.slice(0, ref.indexOf(":")));

/* The side the reader is on, if any: the one a sided section is showing, or that of the gap, decision or tradeoff whose page is open. */
export function sideOf(route: Route, search = window.location.search): Side | null {
  if (route.kind === "doc") return route.doc === "gap" || route.doc === "decision" || route.doc === "tradeoff" ? sideOfRef(route.id) : null;
  if (!SIDED.includes(route.section)) return null;
  const kind = new URLSearchParams(search).get("kind");
  return (SIDES as readonly string[]).includes(kind ?? "") ? (kind as Side) : null;
}

/* A sided section's name, for the side showing: "Product gaps", or "Gaps" for both. */
export const sidedTitle = (side: Side | null, many: string) => (side ? `${SIDE_NAMES[side]} ${many}` : many.charAt(0).toUpperCase() + many.slice(1));

export function routeOf(search: string): Route {
  const params = new URLSearchParams(search);
  /* Older addresses: Steps was Improvements. */
  const tab = params.get("tab") === "improvements" ? "steps" : params.get("tab");
  for (const doc of DOC_KINDS) {
    const id = params.get(doc);
    if (id) return { kind: "doc", doc, id, tab };
  }
  const view = params.get("view");
  /* Older addresses: a domain's page, now an area's, and the domains list, now the features'. */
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
  const section = (SECTIONS as readonly string[]).includes(view ?? "") ? (view as Section) : "overview";
  return { kind: "section", section, tab };
}

/* The product, projects and scope showing now, to carry over to wherever a link goes. */
export function showingParams(search = window.location.search): URLSearchParams {
  const now = new URLSearchParams(search);
  const params = new URLSearchParams();
  for (const key of ["product", "project", "scope", "areas"]) {
    const value = now.get(key);
    if (value) params.set(key, value);
  }
  return params;
}

export const withParams = (params: URLSearchParams, hash?: string) => `${params.size ? `?${params}` : window.location.pathname}${hash ? `#${hash}` : ""}`;

/* A section, such as `?view=left`, with any extra params it takes, such as a filter. The overview needs no view. */
export function sectionHref(section: Section, extra: Record<string, string | null | undefined> = {}): string {
  const params = showingParams();
  if (section !== "overview") params.set("view", section);
  for (const [key, value] of Object.entries(extra)) if (value) params.set(key, value);
  return withParams(params);
}

/* A doc's page, such as `?rule=no-double-booking`, at one of its tabs if named. */
export function docHref(doc: DocKind, id: string, tab?: string | null, hash?: string): string {
  const params = showingParams();
  params.set(doc, id);
  if (tab) params.set("tab", tab);
  return withParams(params, hash);
}

/* The same address with one param changed, or removed with null, such as a page's tab. */
export function withParam(key: string, value: string | null): string {
  const params = new URLSearchParams(window.location.search);
  if (value === null) params.delete(key);
  else params.set(key, value);
  return withParams(params);
}

const NAVIGATED = "docqet:navigate";

/* Go somewhere in the app without reloading. `replace` swaps the current history entry, for changes back shouldn't step through. */
export function navigate(href: string, replace = false) {
  if (replace) window.history.replaceState(null, "", href);
  else window.history.pushState(null, "", href);
  window.dispatchEvent(new Event(NAVIGATED));
}

/* The address's query, kept current as the reader moves around. */
export function useSearch(): string {
  const [search, setSearch] = useState(window.location.search);
  useEffect(() => {
    const update = () => setSearch(window.location.search);
    window.addEventListener("popstate", update);
    window.addEventListener(NAVIGATED, update);
    return () => {
      window.removeEventListener("popstate", update);
      window.removeEventListener(NAVIGATED, update);
    };
  }, []);
  return search;
}

/*
 * A click on an in-app link, `<a href="?…">`, moves without reloading.
 * Anything else, such as a link to another site, one meant for a new tab or
 * a modified click, is left to the browser.
 */
export function followLink(e: React.MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as HTMLElement).closest?.("a");
  if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
  const href = a.getAttribute("href");
  if (!href || href.startsWith("#")) return;
  const url = new URL(href, window.location.href);
  if (url.origin !== window.location.origin || url.pathname !== window.location.pathname) return;
  e.preventDefault();
  navigate(url.search + url.hash || window.location.pathname);
}

/* A param in the address, such as a filter. */
export const param = (key: string) => new URLSearchParams(window.location.search).get(key);
