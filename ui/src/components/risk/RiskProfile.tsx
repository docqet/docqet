import {
  appliesAt,
  ruleOrConstraintRef,
  type Affected,
  type Capability,
  type ExpectedOutcome,
  type Gap,
  type RubricQuality,
  type RuleOrConstraint,
  type Verdict,
} from "../../state";

/* Risk's verdict as a color: unacceptable the alarm color, tolerable the soft yellow, and acceptable neutral, since it may rightly stay open for good. */
export const VERDICT_COLOR: Record<Verdict, string> = { unacceptable: "error.main", tolerable: "impact.inconvenient", acceptable: "text.disabled" };

/* The box a risk's workings sit in. */
export const profileBoxSx = {
  px: 2.5,
  py: 2.25,
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  borderRadius: "10px",
} as const;

/*
 * An expected outcome a gap or open decision leaves unmet, with its quality,
 * and the capabilities it's on whose levels expect it: each of them earns
 * that much less maturity. A tradeoff costs none, so it has no unmet ones.
 * `through` is the rule or constraint it follows from, for the outcome a
 * gap leaves unmet by saying one of them doesn't hold, and null for an
 * outcome named itself.
 */
export type Unmet = { outcome: ExpectedOutcome; quality: RubricQuality; by: Capability[]; through: RuleOrConstraint | null };

/*
 * The expected outcomes an open decision affects that the levels of `on`,
 * the capabilities it's on, expect, so it leaves unmet there. A decision
 * can't affect a rule or constraint, so none follows from one. A gap's
 * come from the server, in `gapUnmet`.
 */
export function unmetOutcomes(affected: Affected[], on: Capability[]): Unmet[] {
  return affected.flatMap((a): Unmet[] => {
    if (a.kind !== "outcome") return [];
    const by = on.filter((c) => appliesAt(a.outcome, c.stability));
    return by.length ? [{ outcome: a.outcome, quality: a.quality, by, through: null }] : [];
  });
}

/*
 * The expected outcomes a gap leaves unmet, as the server works them out,
 * each with the capabilities it leaves it unmet on: one for each outcome it
 * names itself, and one for each rule or constraint it says doesn't hold,
 * for the outcome that follows from it.
 */
export function gapUnmet(gap: Gap): Unmet[] {
  const grouped = new Map<string, Unmet>();
  for (const u of gap.unmet) {
    for (const through of u.through.length ? u.through : [null]) {
      const key = `${through ? ruleOrConstraintRef(through) : ""} ${u.outcome.id}`;
      const at = grouped.get(key) ?? { outcome: u.outcome, quality: u.quality, by: [], through };
      if (!at.by.includes(u.capability)) at.by.push(u.capability);
      grouped.set(key, at);
    }
  }
  return [...grouped.values()];
}
