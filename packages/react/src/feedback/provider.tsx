import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DEFAULT_TEXT, type FeedbackConfig, type FeedbackPlace, type FeedbackText } from "./config";
import { FeedbackForm } from "./FeedbackForm";

/* How the form is opened: where from, if not the page showing, and what it's headed. */
export type OpenOptions = FeedbackPlace & { title?: string };

/* Where the user was when they opened it, settled then, so moving on while it's open doesn't change it. */
export type Place = { page: string; address: string; about: string[]; update: string; title?: string };

type Feedback = {
  config: FeedbackConfig;
  text: FeedbackText;
  place: Place | null;
  open: (options?: OpenOptions) => void;
  close: () => void;
  /* A page of the app's, while it shows, and a button in the corner, which the form sits above. */
  enter: (page: FeedbackPlace) => () => void;
  corner: () => () => void;
};

const Context = createContext<Feedback | null>(null);

export function useFeedbackContext(): Feedback {
  const feedback = useContext(Context);
  if (!feedback) throw new Error("Feedback is used outside of a <FeedbackProvider>");
  return feedback;
}

/*
 * Lets an app's users give feedback, to the Docqet server it's pointed at.
 * Put it around the app, then let users reach the form however suits it: a
 * <FeedbackButton> in the corner or beside something, or anything of the
 * app's own that calls `useFeedback().open()`.
 * docqet:implements capability:take-feedback-in-an-app
 */
export function FeedbackProvider({ children, ...config }: FeedbackConfig & { children: ReactNode }) {
  const [place, setPlace] = useState<Place | null>(null);
  const [corners, setCorners] = useState(0);
  /* The pages that say what they are, the innermost last. */
  const pages = useRef<FeedbackPlace[]>([]);

  const open = useCallback((options: OpenOptions = {}) => {
    const page = pages.current.at(-1);
    const address = options.address ?? page?.address ?? window.location.pathname;
    const about = options.about ?? page?.about ?? [];
    setPlace({
      page: options.page ?? page?.page ?? "",
      address,
      about: typeof about === "string" ? [about] : about,
      update: options.update ?? "",
      title: options.title,
    });
  }, []);
  const close = useCallback(() => setPlace(null), []);
  const enter = useCallback((page: FeedbackPlace) => {
    pages.current.push(page);
    return () => {
      pages.current = pages.current.filter((p) => p !== page);
    };
  }, []);
  const corner = useCallback(() => {
    setCorners((n) => n + 1);
    return () => setCorners((n) => n - 1);
  }, []);

  const text = { ...DEFAULT_TEXT, ...config.text };
  return (
    <Context.Provider value={{ config, text, place, open, close, enter, corner }}>
      {children}
      <FeedbackForm overCorner={corners > 0} />
    </Context.Provider>
  );
}

/* Opens and closes the form from anything of the app's own, such as an item in its menu. */
export function useFeedback() {
  const { open, close, place } = useFeedbackContext();
  return useMemo(() => ({ open, close, isOpen: place !== null }), [open, close, place]);
}

/* Says what the page showing is, and the docs it's about, for feedback given on it. */
export function useFeedbackPage({ page, address, about }: FeedbackPlace) {
  const { enter } = useFeedbackContext();
  const docs = typeof about === "string" ? about : about?.join(" ");
  useEffect(() => enter({ page, address, about: docs?.split(" ") }), [enter, page, address, docs]);
}
