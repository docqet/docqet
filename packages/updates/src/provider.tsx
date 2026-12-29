import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DEFAULT_TEXT, type UpdatesConfig, type UpdatesText } from "./config";
import { load, type Loaded, type Update } from "./load";
import { isUnread, recall, remember, type Read } from "./read";
import { UpdatesPanel } from "./UpdatesPanel";

type Updates = {
  config: UpdatesConfig;
  text: UpdatesText;
  loaded: Loaded | null;
  failed: boolean;
  retry: () => void;
  /* Whether it's open, and on which one update, if only one. */
  opened: { update?: string } | null;
  open: (update?: string) => void;
  close: () => void;
  read: Read;
  unread: Update[];
  markRead: (ids: string[]) => void;
};

const Context = createContext<Updates | null>(null);

export function useUpdatesContext(): Updates {
  const updates = useContext(Context);
  if (!updates) throw new Error("Updates are used outside of an <UpdatesProvider>");
  return updates;
}

/*
 * Shows an app's users what's changed in it, from the Docqet server it's
 * pointed at. Put it around the app, then let users open it however suits:
 * an <UpdatesButton>, or anything of the app's own that calls
 * `useUpdates().open()`.
 * docqet:implements capability:show-updates-in-an-app
 */
export function UpdatesProvider({ children, ...config }: UpdatesConfig & { children: ReactNode }) {
  const { url, appKey, product, project } = config;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [asked, setAsked] = useState(0);
  const [opened, setOpened] = useState<{ update?: string } | null>(null);
  const [read, setRead] = useState(() => recall(config));

  useEffect(() => {
    const stop = new AbortController();
    load({ url, appKey, product, project }, stop.signal).then(
      (now) => {
        setLoaded(now);
        setFailed(false);
      },
      (error) => {
        if (stop.signal.aborted) return;
        /* Why is for whoever builds the app: someone reading can only try again. */
        console.error("What’s new didn’t load:", error);
        setFailed(true);
      },
    );
    return () => stop.abort();
  }, [url, appKey, product, project, asked]);

  const retry = useCallback(() => {
    setFailed(false);
    setAsked((n) => n + 1);
  }, []);
  /* An app can stay open for days, so opening it looks again. */
  const open = useCallback(
    (update?: string) => {
      setOpened({ update });
      retry();
    },
    [retry],
  );
  const close = useCallback(() => setOpened(null), []);
  const markRead = useCallback(
    (ids: string[]) => {
      /* What's kept now, not what was when this page opened, so what was read in another tab stays read. */
      const kept = recall({ url, appKey, product, project });
      const next = { ...kept, opened: true, ids: [...new Set([...kept.ids, ...ids])] };
      remember({ url, appKey, product, project }, next);
      setRead((now) => ({ ...next, ids: [...new Set([...now.ids, ...next.ids])] }));
    },
    [url, appKey, product, project],
  );

  const unread = useMemo(() => loaded?.updates.filter((u) => isUnread(read, u)) ?? [], [loaded, read]);
  const text = { ...DEFAULT_TEXT, ...config.text };
  return (
    <Context.Provider value={{ config, text, loaded, failed, retry, opened, open, close, read, unread, markRead }}>
      {children}
      <UpdatesPanel />
    </Context.Provider>
  );
}

/* Opens it from anything of the app's own, such as an item in its menu, on one update by its ID or on all of them, and says how many haven't been read. */
export function useUpdates() {
  const { open, close, opened, unread } = useUpdatesContext();
  const count = unread.length;
  return useMemo(() => ({ open: (update?: string) => open(update), close, isOpen: opened !== null, unread: count }), [open, close, opened, count]);
}
