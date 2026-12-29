import type { UpdateKind, UpdatesConfig } from "./config";

export type UpdateFile = { id: string; description: string; video: boolean };
export type Update = {
  id: string;
  kind: UpdateKind;
  title: string;
  body: string;
  files: UpdateFile[];
  askedFor: boolean;
  /* The release it's in, once that's out. */
  release: string | null;
  publishedAt: string;
};
export type Release = { id: string; name: string; intro: string; publishedAt: string };
export type Loaded = { updates: Update[]; releases: Release[] };

const at = ({ url, product, project }: UpdatesConfig) =>
  `${url.replace(/\/+$/, "")}/api/v1/products/${encodeURIComponent(product ?? project)}/projects/${encodeURIComponent(project)}/updates`;

/* Everything published for the app. It sends the app's key, and nothing about who's reading. */
export async function load(config: UpdatesConfig, signal: AbortSignal): Promise<Loaded> {
  const response = await fetch(`${at(config)}?key=${encodeURIComponent(config.appKey)}`, { credentials: "omit", referrerPolicy: "no-referrer", signal });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  return (await response.json()) as Loaded;
}

export const fileAddress = (config: UpdatesConfig, update: string, file: string) =>
  `${at(config)}/${encodeURIComponent(update)}/files/${encodeURIComponent(file)}?key=${encodeURIComponent(config.appKey)}`;
