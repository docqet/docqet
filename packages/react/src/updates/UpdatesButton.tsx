import type { ReactNode } from "react";
import { themeStyle } from "./config";
import { Icon } from "./icons";
import { useUpdatesContext } from "./provider";

/*
 * A button that opens what's new: an icon with how many haven't been read,
 * such as for the app's header, or, given an `update`'s ID, a button to put
 * beside the part of the app that changed, which opens on that one. The
 * second shows only while that update is published.
 */
export function UpdatesButton({ update, children, className = "" }: { update?: string; children?: ReactNode; className?: string }) {
  const { config, text, loaded, unread, opened, open, close } = useUpdatesContext();
  const look = { "data-scheme": config.colorScheme ?? "light", style: themeStyle(config.theme) };
  if (update) {
    const it = loaded?.updates.find((u) => u.id === update);
    if (!it) return null;
    return (
      <button type="button" className={`upd upd-open upd-beside ${className}`} {...look} aria-haspopup="dialog" onClick={() => open(update)}>
        <Icon name={it.kind} size={16} />
        {children ?? text.see(text[it.kind])}
      </button>
    );
  }
  const n = unread.length;
  return (
    <button
      type="button"
      className={`upd upd-open upd-header ${className}`}
      {...look}
      aria-haspopup="dialog"
      aria-expanded={opened !== null}
      aria-label={n ? text.buttonUnread(text.title, n) : text.title}
      onClick={() => (opened ? close() : open())}
    >
      <Icon name="news" size={22} />
      {n ? (
        <span className="upd-count" aria-hidden="true">
          {n > 99 ? "99+" : n}
        </span>
      ) : null}
    </button>
  );
}
