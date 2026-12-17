import { useEffect, type ReactNode } from "react";
import { themeStyle } from "./config";
import { Icon } from "./icons";
import { useFeedbackContext, type OpenOptions } from "./provider";

/*
 * A button that opens the form: in the window's corner, or, `inline`, where
 * it's put, such as beside a new part of the app, whose `about` says which
 * doc that part is.
 */
export function FeedbackButton({
  inline = false,
  children,
  className = "",
  ...options
}: OpenOptions & { inline?: boolean; children?: ReactNode; className?: string }) {
  const { config, text, place, open, close, corner } = useFeedbackContext();
  useEffect(() => (inline ? undefined : corner()), [inline, corner]);
  return (
    <button
      type="button"
      className={`fbk fbk-open ${inline ? "fbk-inline" : "fbk-corner"} ${className}`}
      data-scheme={config.colorScheme ?? "light"}
      style={themeStyle(config.theme)}
      aria-haspopup="dialog"
      aria-expanded={inline ? undefined : place !== null}
      onClick={() => (place && !inline ? close() : open(options))}
    >
      <Icon name="feedback" size={18} />
      {children ?? text.button}
    </button>
  );
}
