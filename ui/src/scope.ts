/*
 * The lenses the product is seen through, besides which of its projects
 * show: one initiative, or every one, and some areas, or every one. The
 * address says which, as `?scope=<initiative id>&areas=<id>,<id>`, with no
 * lens when it names none.
 *
 * The server narrows what it serves to them, as `?initiative=` and `?area=`,
 * so every number on every page, maturity, exposure, readiness and steps,
 * counts only the capabilities in all of them.
 */
export type Scope = { initiative: string | null; areas: string[] };

export function scopeOf(search: string): Scope {
  const params = new URLSearchParams(search);
  return { initiative: params.get("scope") || null, areas: (params.get("areas") ?? "").split(",").filter(Boolean) };
}
