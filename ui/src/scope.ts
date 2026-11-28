/*
 * The lenses the product is seen through, besides which of its projects
 * show: by initiative, one of them, what's part of any, what's part of none,
 * or everything, and some areas, or every one. The address says which, as
 * `?scope=<initiative id|any|none>&areas=<id>,<id>`, with no lens when it
 * names none.
 *
 * The server narrows what it serves to them, as `?initiative=` and `?area=`,
 * so every number on every page, maturity, exposure, readiness and steps,
 * counts only the capabilities in all of them.
 */
export type Scope = { initiative: string | null; areas: string[] };

/* The initiative lens's two choices that aren't one initiative: what's part of any, and what's part of none. */
export const ANY_INITIATIVE = "any";
export const NO_INITIATIVE = "none";

export function scopeOf(search: string): Scope {
  const params = new URLSearchParams(search);
  return { initiative: params.get("scope") || null, areas: (params.get("areas") ?? "").split(",").filter(Boolean) };
}
