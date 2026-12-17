import { getOne } from "./client";

/* Which docqet the server is: the image's tag, the commit an untagged image was built from, or "dev" when nothing stamped it; and whether it takes feedback. */
export type VersionResource = { version: string; feedback?: boolean };

/* The server's version. It doesn't change while a page is open, so it's read once, or again after a read that failed. */
let read: Promise<VersionResource> | null = null;
export const getVersion = () =>
  (read ??= getOne<VersionResource>("/version").catch((e: unknown) => {
    read = null;
    throw e;
  }));
