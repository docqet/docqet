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
 * - `self`: it lists the kind of doc the scope is narrowed by, so while that
 *   kind is in the scope it lists only those chosen, and says how to see
 *   them all again.
 * - `unscoped`: it's the same whatever's in scope, such as Docqet's own
 *   glossary, so the scope shows as not applying here.
 */
export type ScopeRelation = { kind: "narrowed" } | { kind: "self"; of: ScopeKind | "initiative" } | { kind: "unscoped" };

const SECTION_RELATION: Partial<Record<Section, ScopeRelation>> = {
  personas: { kind: "self", of: "persona" },
  initiatives: { kind: "self", of: "initiative" },
  glossary: { kind: "unscoped" },
};

export function scopeRelation(route: Route): ScopeRelation {
  if (route.kind === "section") return SECTION_RELATION[route.section] ?? { kind: "narrowed" };
  return { kind: "narrowed" };
}

/* The doc kinds that can be a scope, as a doc page offers it. */
export const SCOPABLE: DocKind[] = ["area", "feature", "persona", "initiative"];
