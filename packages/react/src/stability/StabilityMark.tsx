import { useEffect, useId, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import type { CapabilityRef, ColorScheme } from "./config";
import { useStability } from "./provider";
import { StabilityPopover } from "./StabilityPopover";
import { Track } from "./Track";

export type StabilityMarkProps = {
  /* The capability it's about. Its level, and its name unless `name` is given, are the ones Docqet declares. */
  of: CapabilityRef;
  /* What the app calls it, when that isn't the capability's name. */
  name?: string;
  /* `short` is the cells alone, for a button or navigation. `long` adds the level's name, and `extra-long` how stable that is, for a page's title. */
  size?: "short" | "long" | "extra-long";
  popover?: boolean;
  /* The provider's by default. For a mark on something darker or lighter than the app around it, such as a dark button. */
  colorScheme?: ColorScheme;
};

/* What a mark can be in that takes focus, and does something, itself. */
const CONTROL = "a, button, summary, [role=button], [role=link], [role=tab], [role=menuitem], [role=option]";

/*
 * How stable the part of the app beside it is, with a popover saying what that
 * means on hover, focus or a tap. In a link or a button it opens on hover
 * alone, since a tap there does what the link or button does.
 * docqet:implements capability:see-stability-in-an-app rule:users-never-know-of-docqet
 */
export function StabilityMark({ of, name, size = "long", popover = true, colorScheme }: StabilityMarkProps) {
  const shown = useStability(of, name);
  const mark = useRef<HTMLSpanElement>(null);
  const closing = useRef<number>(undefined);
  const id = useId();
  const [open, setOpen] = useState(false);
  const [inControl, setInControl] = useState(false);
  const isShown = shown !== null;

  useEffect(() => setInControl(Boolean(mark.current?.parentElement?.closest(CONTROL))), [isShown]);
  useEffect(() => () => window.clearTimeout(closing.current), []);

  if (!shown) return null;
  const { level, called, words, text, look } = shown;
  const show = () => {
    window.clearTimeout(closing.current);
    setOpen(true);
  };
  const hide = () => {
    window.clearTimeout(closing.current);
    setOpen(false);
  };
  /* A moment to move the pointer across the gap into the popover, which counts as still being on the mark. */
  const hideSoon = () => {
    window.clearTimeout(closing.current);
    closing.current = window.setTimeout(hide, 150);
  };
  const onlyMouse = (then: () => void) => (e: PointerEvent) => {
    if (e.pointerType !== "touch") then();
  };
  const alone = popover && !inControl;
  /* A tap opens it, and nothing the mark is in, such as a row that opens something. */
  const onTap = (e: MouseEvent) => {
    e.stopPropagation();
    show();
  };

  return (
    <span
      ref={mark}
      className="stb stb-mark"
      {...look(colorScheme)}
      role={size === "short" ? "img" : undefined}
      aria-label={size === "short" ? text.label(called, words.name) : undefined}
      aria-describedby={open ? id : undefined}
      tabIndex={alone ? 0 : undefined}
      onPointerEnter={popover ? onlyMouse(show) : undefined}
      onPointerLeave={popover ? onlyMouse(hideSoon) : undefined}
      onFocus={alone ? show : undefined}
      onBlur={alone ? hide : undefined}
      onClick={alone ? onTap : undefined}
    >
      <Track level={level} />
      {size === "short" ? null : <span>{words.name}</span>}
      {size === "extra-long" ? <span className="stb-word">· {words.inAWord}</span> : null}
      {open ? (
        <StabilityPopover id={id} mark={mark} called={called} level={level} words={words} text={text} look={look()} through={inControl} onClose={hide} />
      ) : null}
    </span>
  );
}
