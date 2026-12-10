import { STABILITY_LEVEL_IDS, type StabilityLevelId } from "../stability/stability";

// Maturity: how far along a Feature or a project is, meaning how close the
// work under way is to being stable and supported, as a percentage, for
// planning: the plain average of what its Capabilities earn. Each earns its
// level's score less each unmet outcome's share of what's left, an outcome
// being unmet while a gap or open decision affects it:
// score × Π(1 − share). What the levels alone give is its declared maturity.
// Whether people can rely on it is readiness, its maturity less what's at
// stake. The maturity concept doc has the rules.
// The server works maturity out with these same numbers; the UI shows them, as in the glossary.

/** Where maturity counts as healthy for most businesses; the last quarter is room to keep evolving. */
export const HEALTHY_MATURITY = 75;

/** Each band's name, by the level it's named for, whose color it takes. */
export const MATURITY_BANDS: Record<StabilityLevelId, string> = {
  prototype: "Experimental",
  alpha: "Emerging",
  beta: "Promising",
  ga: "Established",
};

/** A percentage kept to a whole number from 0 to 100. */
export function clampMaturity(progress: number): number {
  return Math.min(Math.max(Math.round(progress), 0), 100);
}

/**
 * The band a maturity is in, a quarter of the scale each, named and colored
 * for a level: 0–24% is Prototype's, 25–49% Alpha's, 50–74% Beta's, and
 * 75–100% GA's. A Feature whose Capabilities are all at one level lands in
 * that level's band (see MATURITY_LEVELS).
 */
export function maturityBand(progress: number): StabilityLevelId {
  return STABILITY_LEVEL_IDS[Math.min(Math.floor(clampMaturity(progress) / 25), 3)];
}

/**
 * What a Capability at each level declares: its level's score, the most it
 * can earn there. Each score sits inside its level's band, so a Feature whose
 * Capabilities are all at one level, every outcome met, shows in that level's
 * band. Dependable work counts for more by its score, 100 against a
 * Prototype's 15, not by a weight. Drafts have none: they're ideas that may
 * never be built, so they don't count.
 */
export const MATURITY_LEVELS: Record<StabilityLevelId, { score: number }> = {
  prototype: { score: 15 },
  alpha: { score: 35 },
  beta: { score: 60 },
  ga: { score: 100 },
};

/**
 * A Feature's declared maturity from its Capabilities' levels alone, as if
 * every outcome they expect were met: the plain average of their scores in
 * MATURITY_LEVELS, rounded. Drafts are left out. `null` when none has a level
 * yet, since a Feature shows no maturity until then.
 */
export function featureMaturity(levels: (StabilityLevelId | null)[]): number | null {
  const started = levels.filter((level): level is StabilityLevelId => level !== null);
  if (started.length === 0) return null;
  const total = started.reduce((sum, level) => sum + MATURITY_LEVELS[level].score, 0);
  return Math.round(total / started.length);
}
