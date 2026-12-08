/*
 * A project's repository, wherever it's hosted, through the URL templates
 * its docqet.yaml declares: a page to open at a place, and a file's bytes,
 * fetched by the browser straight from the host, never through the Docqet
 * server, so the server never holds a client's code. Only a host that
 * allows cross-origin reads, as public repositories usually do, can be
 * fetched from. A file at a commit never changes, so it's kept in the
 * browser's cache by URL, the oldest let go once there are more than
 * CACHED_FILES.
 * docqet:implements constraint:client-code-stays-with-the-client
 * docqet:implements rule:repository-access-stays-with-the-host
 * docqet:tradeoff tradeoff:code-fetched-by-the-browser
 */

/* Where a project's files can be read, as URL templates. */
export type SourceTemplates = { view: string | null; raw: string | null };

const CACHE = "docqet-source-v1";
const CACHED_FILES = 200;

/* Whether a template's URL is a web page, so it's never a script or anything else a link or fetch could run. */
const isWeb = (url: string) => /^https?:\/\//i.test(url);

/* A template with a place's values put in: {path} a segment at a time, so its slashes stay. */
function fill(template: string, values: { commit: string; path: string; line?: number; end?: number }): string | null {
  const url = template.replace(/\{(commit|path|line|end)\}/g, (_, key: string) => {
    if (key === "path") return values.path.split("/").map(encodeURIComponent).join("/");
    return encodeURIComponent(String(values[key as "commit" | "line" | "end"] ?? ""));
  });
  return isWeb(url) ? url : null;
}

/* The page that shows a place's lines at a commit, or null when there's no template for one. */
export function viewURL(source: SourceTemplates | null, commit: string, path: string, line: number, end: number): string | null {
  return source?.view && commit ? fill(source.view, { commit, path, line, end }) : null;
}

/* The URL a file's bytes are at, at a commit, or null when there's no template for them. */
export function rawURL(source: SourceTemplates | null, commit: string, path: string): string | null {
  return source?.raw && commit ? fill(source.raw, { commit, path }) : null;
}

/* A host's refusal of a file, with its status: 404 when it has nothing at that path at that commit. */
export class RawError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/*
 * A file's text, from the browser's cache, or else fetched from the host
 * without credentials or a referrer, so nothing about who's reading goes
 * with it. It fails when the host refuses, with a RawError, such as 404 for
 * a private repository or a commit that isn't pushed, or when it doesn't
 * allow cross-origin reads.
 */
export async function readRaw(url: string, signal?: AbortSignal): Promise<string> {
  const cache = typeof caches === "undefined" ? null : await caches.open(CACHE).catch(() => null);
  const hit = await cache?.match(url);
  if (hit) return hit.text();
  const response = await fetch(url, { signal, credentials: "omit", referrerPolicy: "no-referrer" });
  if (!response.ok) throw new RawError(response.status, `${url}: ${response.status} ${response.statusText}`);
  const text = await response.text();
  if (cache) {
    await cache.put(url, new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } }));
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - CACHED_FILES)).map((k) => cache.delete(k)));
  }
  return text;
}
