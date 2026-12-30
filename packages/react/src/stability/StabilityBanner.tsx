import type { ReactNode } from "react";
import type { CapabilityRef } from "./config";
import { useStability } from "./provider";
import { Track } from "./Track";

export type StabilityBannerProps = {
  /* The capability it's about, and what the app calls it, as a mark's. */
  of: CapabilityRef;
  name?: string;
  /* What the level means, and what to do about it, by default. */
  title?: ReactNode;
  children?: ReactNode;
  /* A button of the app's own, such as one to give feedback. */
  action?: ReactNode;
};

/*
 * A level at the top of the few places where missing it would cost someone
 * something, such as a prototype's made-up data. Like a mark, it goes away by
 * itself once the capability is GA, unless the app marks that too.
 * docqet:implements capability:see-stability-in-an-app rule:users-never-know-of-docqet
 */
export function StabilityBanner({ of, name, title, children, action }: StabilityBannerProps) {
  const shown = useStability(of, name);
  if (!shown) return null;
  const { level, called, words, text, look } = shown;
  return (
    <section className="stb stb-banner" {...look()} aria-label={text.label(called, words.name)}>
      <div>
        <span className="stb-mark">
          <Track level={level} />
          <span>{words.name}</span>
          <span className="stb-word">· {words.inAWord}</span>
        </span>
        <p className="stb-title">{title ?? words.summary}</p>
        <p className="stb-muted">{children ?? words.advice}</p>
      </div>
      {action}
    </section>
  );
}
