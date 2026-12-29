import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { createPortal } from "react-dom";
import { LEVELS, type LevelText, type StabilityLevel, type StabilityText } from "./config";

type Props = {
  id: string;
  mark: RefObject<HTMLSpanElement | null>;
  called: string;
  level: StabilityLevel;
  words: LevelText;
  text: StabilityText;
  look: { style: CSSProperties };
  /* Whether the pointer goes through it, to what's under it. */
  through: boolean;
  onClose: () => void;
};

const GAP = 8;

/*
 * What a mark's level means. It's drawn at the end of the page, so nothing
 * around the mark cuts it off, under the mark, or over it where there's no room.
 */
export function StabilityPopover({ id, mark, called, level, words, text, look, through, onClose }: Props) {
  const card = useRef<HTMLSpanElement>(null);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const place = () => {
      if (!mark.current || !card.current) return;
      const over = mark.current.getBoundingClientRect();
      const { offsetWidth: width, offsetHeight: height } = card.current;
      const { clientWidth, clientHeight } = document.documentElement;
      const fits = over.bottom + GAP + height <= clientHeight - GAP || over.top < height + 2 * GAP;
      setAt({
        left: Math.max(GAP, Math.min(over.left, clientWidth - width - GAP)),
        top: fits ? over.bottom + GAP : over.top - GAP - height,
      });
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [mark]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const onPress = (e: Event) => {
      const on = e.target as Node;
      if (!mark.current?.contains(on) && !card.current?.contains(on)) onClose();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPress);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPress);
    };
  }, [mark, onClose]);

  return createPortal(
    <span
      ref={card}
      id={id}
      role="tooltip"
      className="stb stb-popover"
      {...look}
      style={{ ...look.style, ...(at ?? { left: 0, top: 0, visibility: "hidden" }), pointerEvents: through ? "none" : undefined }}
      /* React hands a click here on to whatever the mark is in, such as a row that opens something. */
      onClick={(e) => e.stopPropagation()}
      /* Pressing it leaves the mark focused, so it stays open. */
      onMouseDown={(e) => e.preventDefault()}
    >
      <span className="stb-head">
        <strong>{words.fullName}</strong> {words.inAWord}
      </span>
      <span className="stb-levels" aria-hidden="true">
        {LEVELS.map((l, i) => (
          <span key={l} data-lit={i <= LEVELS.indexOf(level) || undefined} data-here={l === level || undefined}>
            {text.levels[l].name}
          </span>
        ))}
      </span>
      <span className="stb-line">{text.isIn(<strong>{called}</strong>, words.fullName)}</span>
      <span className="stb-line stb-muted">
        {words.summary} {words.expect}
      </span>
    </span>,
    /* A modal dialog covers the rest of the page, so a mark in one has it there. */
    mark.current?.closest("dialog") ?? document.body,
  );
}
