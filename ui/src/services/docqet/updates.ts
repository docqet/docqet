import { getAll, remove, send } from "./client";
import { deleteObject, uploadObject } from "./objects";

/*
 * What the users of the product's apps are told has changed, for the team to
 * write and publish. It's all here only when the server keeps updates, which
 * its version says.
 */

export type UpdateKind = "new" | "improved" | "fixed";
export type UpdateFile = { objectId: string; name: string; description: string; size: number; video: boolean };
export type Update = {
  id: string;
  project: string;
  kind: UpdateKind;
  title: string;
  body: string;
  files: UpdateFile[];
  /* The docs it's about, as references, such as `capability:check-out`. */
  docs: string[];
  /* The feedback it answers, by the ID of each piece or group. */
  answers: string[];
  /* Whether users are told that people asked for it. */
  askedFor: boolean;
  commits: string[];
  /* Whether a draft is published once all its commits are live, as a deploy's pipeline says. */
  publishWhenLive: boolean;
  release: string | null;
  draftedBy: string;
  publishedBy: string;
  createdAt: string;
  /* Null while it's a draft. */
  publishedAt: string | null;
};
export type Release = { id: string; project: string; name: string; intro: string; createdAt: string; publishedAt: string | null };

/* What to change of an update. An empty release is none. */
export type UpdateChange = Partial<
  Pick<Update, "kind" | "title" | "body" | "docs" | "answers" | "askedFor" | "commits" | "publishWhenLive"> & { release: string }
>;

export const MAX_UPDATE_FILES = 5;

const at = (product: string, ...path: string[]) => `/products/${[product, ...path].map(encodeURIComponent).join("/")}`;

/* Everything written about a product, newest first, drafts among them. */
export const listUpdates = (product: string, signal?: AbortSignal) => getAll<Update>(at(product, "updates"), signal);
export const listReleases = (product: string, signal?: AbortSignal) => getAll<Release>(at(product, "releases"), signal);

export const draftUpdate = (product: string, project: string, change: UpdateChange) => send<Update>("POST", at(product, "updates"), { project, ...change });
export const editUpdate = (product: string, id: string, change: UpdateChange) => send<Update>("PATCH", at(product, "updates", id), change);
export const publishUpdate = (product: string, id: string, closeFeedback: boolean) =>
  send<Update>("POST", at(product, "updates", id, "publish"), { closeFeedback });
export const takeBackUpdate = (product: string, id: string) => send<Update>("POST", at(product, "updates", id, "take-back"), {});
export const deleteUpdate = (product: string, id: string) => remove(at(product, "updates", id));

/* Uploads an image or video and puts it on an update, described for people who can't see it. When the update can't take it, it isn't kept. */
export async function attachToUpdate(product: string, project: string, id: string, file: File, description: string) {
  const object = await uploadObject(product, project, file);
  try {
    return await send<Update>("POST", at(product, "updates", id, "files"), { objectId: object.id, description });
  } catch (e) {
    await deleteObject(product, object.id).catch(() => {});
    throw e;
  }
}
export const detachFromUpdate = (product: string, id: string, object: string) => remove(at(product, "updates", id, "files", object));

export const startRelease = (product: string, project: string, name: string, intro: string) =>
  send<Release>("POST", at(product, "releases"), { project, name, intro });
export const editRelease = (product: string, id: string, change: { name?: string; intro?: string }) =>
  send<Release>("PATCH", at(product, "releases", id), change);
export const publishRelease = (product: string, id: string, closeFeedback: boolean) =>
  send<Release>("POST", at(product, "releases", id, "publish"), { closeFeedback });
export const takeBackRelease = (product: string, id: string) => send<Release>("POST", at(product, "releases", id, "take-back"), {});
export const deleteRelease = (product: string, id: string) => remove(at(product, "releases", id));
