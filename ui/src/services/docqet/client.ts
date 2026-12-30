/*
 * The Docqet server's API, which is all the UI reads: where it is, how a read
 * of what's showing is asked for, paging through a list, sending a change,
 * and turning the errors it answers with into thrown errors. Each resource's module builds on
 * this. Every function takes an optional AbortSignal, so a caller can cancel
 * a read it no longer needs. The resources are as
 * api/internal/handlers/http/resources.go defines them.
 */

/* What a read shows of a product: some of its projects, or all of them, one initiative, what's in any or none, or everything, and some areas, features and personas, or every one of each. */
export type Showing = { product: string; projects: string[]; initiative: string | null; areas: string[]; features: string[]; personas: string[] };

/* A read of the whole product, through no scope, such as to choose a scope from. */
export const wholeProduct = (product: string): Showing => ({ product, projects: [], initiative: null, areas: [], features: [], personas: [] });

/* Whether a read is through no scope, so it has the whole product. */
export const isWhole = (s: Showing) => !s.projects.length && !s.initiative && !s.areas.length && !s.features.length && !s.personas.length;

const base = "/api/v1";

/* The query a read of what's showing takes, with any of its own. */
function query(showing: Showing, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams();
  if (showing.projects.length) params.set("project", showing.projects.join(","));
  if (showing.initiative) params.set("initiative", showing.initiative);
  if (showing.areas.length) params.set("area", showing.areas.join(","));
  if (showing.features.length) params.set("feature", showing.features.join(","));
  if (showing.personas.length) params.set("persona", showing.personas.join(","));
  for (const [k, v] of Object.entries(extra)) if (v) params.set(k, v);
  return params.size ? `?${params}` : "";
}

/* An error the API answered with, with the message it gave. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/*
 * A read the server refused for want of a sign-in, which happens when the
 * provider's token in the browser's cookie runs out while a page is open, or
 * the person signed out in another tab: goes to sign in, which renews a
 * sign-in that ran out without asking and shows the sign-in page otherwise,
 * then comes back to the page.
 * docqet:implements capability:sign-in
 */
function signIn() {
  window.location.assign(`/auth/sign-in?return=${encodeURIComponent(window.location.pathname + window.location.search)}`);
}

async function request(path: string, init: RequestInit): Promise<Response> {
  const response = await fetch(base + path, { cache: "no-store", ...init });
  if (response.status === 401) signIn();
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(response.status, `${path}: ${body?.error ?? `${response.status} ${response.statusText}`}`);
  }
  return response;
}

const get = (path: string, signal?: AbortSignal) => request(path, { signal });

/* Sends a change, as JSON, and gives what the server made of it. */
export async function send<T>(method: "POST" | "PATCH", path: string, body: unknown): Promise<T> {
  return (await (await request(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json()) as T;
}

/* Sends a file's bytes as they are, and gives what the server made of it. */
export async function sendFile<T>(path: string, file: File): Promise<T> {
  return (await (await request(path, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: file })).json()) as T;
}

/* Deletes something. */
export async function remove(path: string): Promise<void> {
  await request(path, { method: "DELETE" });
}

/* Where the browser itself opens something the API serves, such as a file. */
export const apiHref = (path: string) => base + path;

/* One resource. */
export async function getOne<T>(path: string, signal?: AbortSignal): Promise<T> {
  return (await (await get(path, signal)).json()) as T;
}

/* Every item of a list, paging through it. */
export async function getAll<T>(path: string, signal?: AbortSignal): Promise<T[]> {
  const items: T[] = [];
  const join = path.includes("?") ? "&" : "?";
  for (let page = 1; ; page++) {
    const response = await get(`${path}${join}size=500&page=${page}`, signal);
    const got = (await response.json()) as T[];
    items.push(...got);
    const total = Number(response.headers.get("X-Total-Count") ?? items.length);
    if (items.length >= total || got.length === 0) return items;
  }
}

/* Whether an error is a request being cancelled, which callers ignore rather than report. */
export const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError";

/*
 * Why the server refused a read, as it said, when it answered and the fault
 * was in what was asked, such as a doc that isn't showing: an error status
 * below 500. Null when it couldn't be reached or failed itself, which is
 * said differently.
 */
export const refusal = (error: Error | null): string | null => (error instanceof ApiError && error.status < 500 ? error.message : null);

/* A path under the product showing, with what's showing and any query of its own. */
export const productPath = (showing: Showing, path: string, extra: Record<string, string> = {}) =>
  `/products/${encodeURIComponent(showing.product)}${path}${query(showing, extra)}`;
