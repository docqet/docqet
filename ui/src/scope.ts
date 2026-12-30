import { useSyncExternalStore } from "react";
import type { DocKind, Route, Section } from "./routes";

/*
 * The scope the product is seen through, besides which of its projects
 * show: by initiative, one of them, what's part of any, what's part of none,
 * or everything, and some areas, some features and some personas, or every
 * one of each. The address says which, as
 * `?scope=<initiative id|any|none>&areas=<id>,<id>&features=<id>&personas=<id>`,
 * with no scope when it names none.
 *
 * The server narrows what it serves to it, as `?initiative=`, `?area=`,
 * `?feature=` and `?persona=`, so every number on every page, maturity,
 * exposure, readiness and steps, counts only the capabilities in all of it.
 */
export type Scope = { initiative: string | null; areas: string[]; features: string[]; personas: string[] };

/* The initiative scope's two choices that aren't one initiative: what's part of any, and what's part of none. */
export const ANY_INITIATIVE = "any";
export const NO_INITIATIVE = "none";

/* The kinds of doc the scope can be narrowed to many of, and the address param each is in. */
export const SCOPE_KINDS = ["area", "feature", "persona"] as const;
export type ScopeKind = (typeof SCOPE_KINDS)[number];
export const SCOPE_PARAM: Record<ScopeKind | "initiative", string> = { initiative: "scope", area: "areas", feature: "features", persona: "personas" };
/* Every param the scope is in, to carry it over or take it all off. */
export const SCOPE_PARAMS = Object.values(SCOPE_PARAM);

const list = (params: URLSearchParams, key: string) => (params.get(key) ?? "").split(",").filter(Boolean);

export function scopeOf(search: string): Scope {
  const params = new URLSearchParams(search);
  return {
    initiative: params.get(SCOPE_PARAM.initiative) || null,
    areas: list(params, SCOPE_PARAM.area),
    features: list(params, SCOPE_PARAM.feature),
    personas: list(params, SCOPE_PARAM.persona),
  };
}

/* The IDs of one kind in the scope. */
export const scopedOf = (scope: Scope, kind: ScopeKind): string[] => (kind === "area" ? scope.areas : kind === "feature" ? scope.features : scope.personas);

/* Whether the scope narrows anything. */
export const isScoped = (scope: Scope) => scope.initiative !== null || scope.areas.length + scope.features.length + scope.personas.length > 0;

/*
 * How a page relates to the scope, so none quietly ignores it or fights it:
 *
 * - `narrowed`: it shows only what's in scope, and every figure counts only that.
 * - `self`: it lists the kinds of doc the scope is narrowed by, so while one
 *   of them is in the scope it lists only those chosen, and says how to see
 *   them all again.
 * - `unscoped`: it's the same whatever's in scope, such as Docqet's own
 *   guide, so the scope shows as not applying here.
 */
export type ScopeRelation = { kind: "narrowed" } | { kind: "self"; of: (ScopeKind | "initiative")[] } | { kind: "unscoped" };

const SECTION_RELATION: Partial<Record<Section, ScopeRelation>> = {
  features: { kind: "self", of: ["area", "feature"] },
  personas: { kind: "self", of: ["persona"] },
  initiatives: { kind: "self", of: ["initiative"] },
  guide: { kind: "unscoped" },
};

export function scopeRelation(route: Route): ScopeRelation {
  if (route.kind === "section") return SECTION_RELATION[route.section] ?? { kind: "narrowed" };
  return { kind: "narrowed" };
}

/* The doc kinds that can be a scope, as a doc page offers it. */
export const SCOPABLE: DocKind[] = ["area", "feature", "persona", "initiative"];

/* ——— How the scope's parts nest ——— */

/*
 * An area, feature, persona or initiative to choose, read through no scope:
 * the projects it's in, a feature's area, and the features a persona's or
 * initiative's capabilities are in.
 */
export type ScopeChoice = { id: string; name: string; hint?: string; projects: string[]; area?: string | null; features?: string[] };
export type ScopeChoices = Record<ScopeKind | "initiative", ScopeChoice[]>;

/* Whether something to choose is in one of the projects showing. */
export const inProjects = (c: ScopeChoice, projects: string[]) => c.projects.some((p) => projects.includes(p));

/* What each kind offers, given the rest of the scope, by ID. */
export type Offered = Record<ScopeKind | "initiative", Set<string>>;

/*
 * The structure nests: projects hold areas, and areas hold features, so an
 * area is offered only when it's in a project showing, and a feature only
 * when it's in one and in a chosen area, if any are. Initiatives and
 * personas cut across it, so each is offered when it's in a project showing
 * and, with areas or features chosen, something it's for is in the features
 * left: those chosen, or else every one offered. Otherwise every one in a
 * project showing is, even one nothing serves yet.
 */
export function offeredIn(scope: Scope, projects: string[], choices: ScopeChoices): Offered {
  const here = (c: ScopeChoice) => inProjects(c, projects);
  const areas = choices.area.filter(here);
  const chosenAreas = scope.areas.filter((id) => areas.some((a) => a.id === id));
  const features = choices.feature.filter((f) => here(f) && (!chosenAreas.length || (f.area != null && chosenAreas.includes(f.area))));
  const chosenFeatures = scope.features.filter((id) => features.some((f) => f.id === id));
  const left = new Set(chosenFeatures.length ? chosenFeatures : features.map((f) => f.id));
  const narrowed = chosenAreas.length > 0 || chosenFeatures.length > 0;
  const across = (c: ScopeChoice) => here(c) && (!narrowed || (c.features ?? []).some((f) => left.has(f)));
  return {
    area: new Set(areas.map((a) => a.id)),
    feature: new Set(features.map((f) => f.id)),
    persona: new Set(choices.persona.filter(across).map((p) => p.id)),
    initiative: new Set(choices.initiative.filter(across).map((i) => i.id)),
  };
}

/* What a scope took out because what holds it no longer offers it: each kind's names. */
export type Dropped = { kind: ScopeKind | "initiative"; names: string[] }[];

/*
 * The scope with nothing chosen that what it's within doesn't offer, a
 * level at a time, since taking out an area can take out features, and
 * those personas and an initiative: areas outside the projects showing,
 * then features outside them or the areas left, then personas and an
 * initiative with nothing in the features left. Any and none span every
 * initiative, so they always stay. Choices not read yet take nothing out.
 */
export function withinParents(scope: Scope, projects: string[], choices: ScopeChoices): { scope: Scope; dropped: Dropped } {
  const dropped: Dropped = [];
  const nameOf = (kind: ScopeKind | "initiative", id: string) => choices[kind].find((c) => c.id === id)?.name ?? id;
  const keep = (kind: ScopeKind | "initiative", ids: string[], offered: Set<string>) => {
    if (!choices[kind].length) return ids;
    const gone = ids.filter((id) => !offered.has(id));
    if (gone.length) dropped.push({ kind, names: gone.map((id) => nameOf(kind, id)) });
    return ids.filter((id) => offered.has(id));
  };
  let next = { ...scope };
  next = { ...next, areas: keep("area", next.areas, offeredIn(next, projects, choices).area) };
  next = { ...next, features: keep("feature", next.features, offeredIn(next, projects, choices).feature) };
  const offered = offeredIn(next, projects, choices);
  next = { ...next, personas: keep("persona", next.personas, offered.persona) };
  if (next.initiative && next.initiative !== ANY_INITIATIVE && next.initiative !== NO_INITIATIVE) {
    next = { ...next, initiative: keep("initiative", [next.initiative], offered.initiative)[0] ?? null };
  }
  return { scope: next, dropped };
}

/* The address params a scope sets, `null` for each it doesn't, to apply over the current address. */
export function scopeParams(scope: Scope): Record<string, string | null> {
  const join = (ids: string[]) => (ids.length ? ids.join(",") : null);
  return {
    [SCOPE_PARAM.initiative]: scope.initiative,
    [SCOPE_PARAM.area]: join(scope.areas),
    [SCOPE_PARAM.feature]: join(scope.features),
    [SCOPE_PARAM.persona]: join(scope.personas),
  };
}

/* What a scope took out, in a sentence, or null when it took out nothing. */
export function droppedSentence(dropped: Dropped): string | null {
  if (!dropped.length) return null;
  const names = dropped.flatMap((d) => d.names);
  const list = names.length <= 3 ? names.join(", ") : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
  return `Took ${list} out of the scope: ${names.length === 1 ? "it isn't" : "they aren't"} in what's left of it.`;
}

/*
 * What the last change to the scope took out, until the scope bar has said
 * it. It's kept, not only sent, since an address can be tidied before the
 * page it's on, and its scope bar, are there.
 */
let droppedNow: string | null = null;
const droppedListeners = new Set<() => void>();
function setDropped(sentence: string | null) {
  droppedNow = sentence;
  droppedListeners.forEach((l) => l());
}
export function useDropped(): [string | null, () => void] {
  const sentence = useSyncExternalStore(onDropped, () => droppedNow);
  return [sentence, clearDropped];
}
const onDropped = (listener: () => void) => {
  droppedListeners.add(listener);
  return () => void droppedListeners.delete(listener);
};
const clearDropped = () => setDropped(null);
export function announceDropped(dropped: Dropped) {
  const sentence = droppedSentence(dropped);
  if (sentence) setDropped(sentence);
}
