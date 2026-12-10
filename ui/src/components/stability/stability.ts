import type { Theme } from "@mui/material/styles";

// Stability levels: Prototype, Alpha, Beta, and GA, after Draft. Each level sets the
// expectation for how stable something is, for the people who use it and the
// engineers who build on it. What each means, and what to expect of it, is
// in Docqet's guide, as the stability term's values (`stability/beta`);
// these are how the UI names and marks them.

export const STABILITY_LEVEL_IDS = ["prototype", "alpha", "beta", "ga"] as const;

export type StabilityLevelId = (typeof STABILITY_LEVEL_IDS)[number];

export type StabilityLevel = {
  id: StabilityLevelId;
  /** Short name shown on marks, e.g. "GA". */
  name: string;
  /** Name in running text and the popover, e.g. "General Availability". */
  fullName: string;
  /** How stable it is, in a word or two, e.g. "Refining". The extra-long mark and the popover show it. */
  stability: string;
  /** GitHub label for issues and pull requests that target this level. */
  label: { name: string; color: string; description: string };
};

export const STABILITY: Record<StabilityLevelId, StabilityLevel> = {
  prototype: {
    id: "prototype",
    name: "Prototype",
    fullName: "Prototype",
    stability: "Exploring",
    label: {
      name: "stability: prototype",
      color: "6f6982",
      description: "Prototype: exploring an idea; expect it to change completely or be thrown away",
    },
  },
  alpha: {
    id: "alpha",
    name: "Alpha",
    fullName: "Alpha",
    stability: "Developing",
    label: {
      name: "stability: alpha",
      color: "db2777",
      description: "Alpha: works but still taking shape; expect frequent breaking changes and bugs",
    },
  },
  beta: {
    id: "beta",
    name: "Beta",
    fullName: "Beta",
    stability: "Refining",
    label: {
      name: "stability: beta",
      color: "2563eb",
      description: "Beta: refining; occasional breaking changes, announced ahead of time when we can",
    },
  },
  ga: {
    id: "ga",
    name: "GA",
    fullName: "General Availability",
    stability: "Stable",
    label: {
      name: "stability: ga",
      color: "047857",
      description: "GA: generally available and stable; rare breaking changes, announced with a deprecation window",
    },
  },
};

export const STABILITY_LEVELS: StabilityLevel[] = STABILITY_LEVEL_IDS.map((id) => STABILITY[id]);

/*
 * Draft comes before the levels: a placeholder for an idea, declared with no
 * work started, so it isn't one and has no stability. It changes nothing and
 * counts toward nothing. It's marked like them, with none of the Track lit,
 * and in muted text rather than a color of its own, since it has no level to
 * color.
 */
export const DRAFT = {
  id: "draft",
  name: "Draft",
  fullName: "Draft",
  stability: "Not started",
} as const;

/** What a stability mark can show: a level, or Draft. */
export type StabilityMarkLevel = StabilityLevelId | typeof DRAFT.id;

/** The level's position, 1 (Prototype) to 4 (GA), or 0 for Draft. */
export function stabilityStep(id: StabilityMarkLevel): number {
  return STABILITY_LEVEL_IDS.indexOf(id as StabilityLevelId) + 1;
}

/*
 * A level's color as the text color, from the theme's stability palette
 * (lilac grey, pink, blue and green), in the shade for the color scheme.
 */
export function levelColor(id: StabilityMarkLevel) {
  if (id === DRAFT.id) return { color: "text.secondary" };
  return (theme: Theme) => ({ color: theme.vars.palette.stability[id] });
}

/* A capability's level by name: "GA", or "Draft" for one declared and not started. */
export const levelName = (level: StabilityLevelId | null) => (level ? STABILITY[level].name : "Draft");
