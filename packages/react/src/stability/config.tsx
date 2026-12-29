import type { CSSProperties, ReactNode } from "react";

/* The four levels, in order. A draft isn't one: it has no mark, since there's nothing to rely on yet. */
export const LEVELS = ["prototype", "alpha", "beta", "ga"] as const;
export type StabilityLevel = (typeof LEVELS)[number];

/* A capability, as Docqet's docs refer to it, such as "capability:check-in". */
export type CapabilityRef = `capability:${string}`;

/* Each started capability's name and level, as Docqet declares them. The Vite plugin makes it. */
export type StabilityLevels = Partial<Record<CapabilityRef, { name: string; level: StabilityLevel }>>;

/*
 * The popover's and banner's look, for an app to make its own. Each is a CSS
 * variable too, as `--stability-card`, on `.stb`. The levels' colors aren't
 * here: they're the same in every app, so a level always looks like itself.
 */
export type StabilityTheme = Partial<Record<"card" | "ink" | "muted" | "line" | "accent" | "radius" | "shadow" | "font", string>>;

export const themeStyle = (theme: StabilityTheme = {}) => Object.fromEntries(Object.entries(theme).map(([k, v]) => [`--stability-${k}`, v])) as CSSProperties;

export type LevelText = {
  name: string;
  /* Its name in a sentence, and at the top of the popover. */
  fullName: string;
  /* How stable it is, in a word. */
  inAWord: string;
  /* What it means, in a sentence, then what to expect of it. */
  summary: string;
  expect: string;
  /* What to do about it, which the banner says. */
  advice: string;
};

/* Every word a mark, its popover and a banner say, for an app to translate. What each level means is Docqet's own guide's, so change them together. */
export const DEFAULT_TEXT = {
  levels: {
    prototype: {
      name: "Prototype",
      fullName: "Prototype",
      inAWord: "Exploring",
      summary: "Explores an idea so we can choose a direction.",
      expect: "Its data may be fake, and it may change completely or be thrown away.",
      advice: "React to it and help choose the direction. Don’t use it for real work, or trust the data it shows.",
    },
    alpha: {
      name: "Alpha",
      fullName: "Alpha",
      inAWord: "Developing",
      summary: "Works, but is still taking shape.",
      expect: "Expect frequent breaking changes and bugs.",
      advice: "Try it with real work and share feedback. Keep your current way of working as a fallback, and don’t keep the only copy of anything there.",
    },
    beta: {
      name: "Beta",
      fullName: "Beta",
      inAWord: "Refining",
      summary: "Settled enough for real use.",
      expect: "Breaking changes and bugs are occasional. We aim to announce breaking changes ahead of time, but can’t always.",
      advice: "Use it for real work, with a fallback for anything critical.",
    },
    ga: {
      name: "GA",
      fullName: "General Availability",
      inAWord: "Stable",
      summary: "Generally available and stable.",
      expect: "It keeps working as it does today. Breaking changes are rare, announced ahead of time, and come with time to move over.",
      advice: "Depend on it, including for business-critical work.",
    },
  } as Record<StabilityLevel, LevelText>,
  isIn: (name: ReactNode, level: string): ReactNode => (
    <>
      {name} is in {level}.
    </>
  ),
  /* What a mark with no word, and a banner, say to a screen reader. */
  label: (name: string, level: string) => `${name}: ${level}`,
};
export type StabilityText = typeof DEFAULT_TEXT;

export type ColorScheme = "light" | "dark" | "auto";

export type StabilityConfig = {
  /* What Docqet declares, from "@docqet/react/stability/levels". */
  levels: StabilityLevels;
  /* Whether what's GA is marked too. It isn't by default: it's what people expect of an app. */
  showGa?: boolean;
  theme?: StabilityTheme;
  /* Light by default. "auto" follows the device. */
  colorScheme?: ColorScheme;
  text?: Partial<StabilityText>;
};
