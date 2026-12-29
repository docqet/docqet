import { apiHref, remove, sendFile } from "./client";

/*
 * The files people upload. Whatever has one, such as an update, has its ID as
 * `objectId`, and the file itself is read here.
 */

export type DocqetObject = { id: string; project: string; name: string; contentType: string; size: number; createdAt: string };

export const MAX_OBJECT_BYTES = 10 * 1024 * 1024;

const at = (product: string, id = "") => `/products/${encodeURIComponent(product)}/objects${id && `/${encodeURIComponent(id)}`}`;

export const uploadObject = (product: string, project: string, file: File) =>
  sendFile<DocqetObject>(`${at(product)}?${new URLSearchParams({ project, name: file.name })}`, file);
/* Deletes one that nothing has. What has one deletes it by letting it go. */
export const deleteObject = (product: string, id: string) => remove(at(product, id));

/* Where the file itself is. */
export const objectHref = (product: string, id: string) => apiHref(`${at(product, id)}/content`);
