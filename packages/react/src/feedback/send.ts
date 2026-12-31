import type { Along } from "./along";
import type { FeedbackConfig, FeedbackKind } from "./config";

/* The most files the server takes with one piece of feedback, and the largest. */
export const MAX_FILES = 5;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export type Said = { type: FeedbackKind | null; words: string; summary: string; files: File[] };

/* The server has had as much as it takes from here for now, and will take this later. */
export class BusyError extends Error {}

/*
 * Sends a piece of feedback to the Docqet server. What goes is what the user
 * said and what's along with it, which they could see: no cookies, and nothing
 * more about the browser or the person. It throws when the
 * server can't be reached or won't keep it, and a BusyError when it's had too
 * much from this address for now. The key says which app it is, and goes in the
 * address, so a browser sends it all in one request.
 * docqet:implements rule:only-chosen-details-kept rule:feedback-needs-no-sign-in
 */
export async function send(config: FeedbackConfig, said: Said, along: Along): Promise<void> {
  const { files, ...rest } = said;
  const form = new FormData();
  /* An update, an email and an error only when there is one, as a server from before there were any refuses it. */
  form.set("feedback", JSON.stringify({ ...rest, type: rest.type ?? "", ...along, update: along.update || undefined }));
  for (const file of files) form.append("files", file);
  const path = `/api/v1/products/${encodeURIComponent(config.product ?? config.project)}/projects/${encodeURIComponent(config.project)}/feedback?key=${encodeURIComponent(config.appKey)}`;
  const response = await fetch(config.url.replace(/\/+$/, "") + path, { method: "POST", body: form, credentials: "omit", referrerPolicy: "no-referrer" });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    const why = body?.error ?? `${response.status} ${response.statusText}`;
    throw response.status === 429 ? new BusyError(why) : new Error(why);
  }
}
