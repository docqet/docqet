import type { UpdatesConfig } from "./config";
import type { Update } from "./load";

/*
 * What someone has read, kept in their browser by update, so one read in a
 * release or on its own is read everywhere. `from` is when they first had it:
 * what came out long before that isn't news to them.
 */
export type Read = { from: number; ids: string[]; opened: boolean };

const NEWS = 30 * 24 * 60 * 60 * 1000;
const keyOf = ({ product, project }: UpdatesConfig) => `updates:${product ?? project}/${project}`;

export function recall(config: UpdatesConfig): Read {
  const first: Read = { from: Date.now(), ids: [], opened: false };
  try {
    const kept = JSON.parse(localStorage.getItem(keyOf(config)) ?? "null") as Read | null;
    if (kept && Array.isArray(kept.ids) && typeof kept.from === "number") return kept;
  } catch {
    /* A browser that keeps nothing: everything's unread again next time. */
  }
  remember(config, first);
  return first;
}

export function remember(config: UpdatesConfig, read: Read) {
  try {
    localStorage.setItem(keyOf(config), JSON.stringify(read));
  } catch {
    /* As above. */
  }
}

/* docqet:implements rule:an-update-is-read-once */
export const isUnread = (read: Read, update: Update) => !read.ids.includes(update.id) && Date.parse(update.publishedAt) > read.from - NEWS;
