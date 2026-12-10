import { getOne } from "./client";

/* Which docqet the server is: the image's tag, the commit an untagged image was built from, or "dev" when nothing stamped it. */
export type VersionResource = { version: string };

/* The server's version. It doesn't change while a page is open, so it's read once. */
let read: Promise<VersionResource> | null = null;
export const getVersion = () => (read ??= getOne<VersionResource>("/version"));
