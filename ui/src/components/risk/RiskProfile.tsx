import { appliesAt, type Affected, type Capability, type ExpectedOutcome, type Risk, type Rule, type RubricQuality, type Verdict } from "../../state";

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
 * A claim a gap or rated decision breaks: the expected outcome, with its
 * quality, or the rule; whether it's not met, or open where a decision
 * leaves it unsettled; and the capabilities it's broken on.
 */
export type Claim = {
  standing: "not-met" | "open";
  by: Capability[];
  outcome?: { outcome: ExpectedOutcome; quality: RubricQuality };
  rule?: Rule;
};

/* The capabilities it's on that have a level, so claim something. */
const started = (risk: Risk) => risk.on.filter((o) => o.weight > 0).map((o) => o.capability);

/*
 * The claims a gap breaks: each rule it affects that a capability it's on
 * with a level follows, and each expected outcome it affects that a
 * capability it's on is at a level to expect.
 */
export function gapClaims(affected: Affected[], risk: Risk): Claim[] {
  const on = started(risk);
  return affected.flatMap((a): Claim[] => {
    if (a.kind === "rule") {
      const by = on.filter((c) => c.rules.includes(a.rule.id));
      return by.length ? [{ standing: "not-met", by, rule: a.rule }] : [];
    }
    if (a.kind === "outcome") {
      const by = on.filter((c) => appliesAt(a.outcome, c.stability));
      return by.length ? [{ standing: "not-met", by, outcome: a }] : [];
    }
    return [];
  });
}

/*
 * The claims a rated decision breaks: each expected outcome it leaves open
 * that a capability it's on is at a level to expect, since whether it's met
 * isn't settled, so nobody can vouch for what people rely on.
 */
export function decisionClaims(affected: Affected[], risk: Risk): Claim[] {
  const on = started(risk);
  return affected.flatMap((a): Claim[] => {
    if (a.kind !== "outcome") return [];
    const by = on.filter((c) => appliesAt(a.outcome, c.stability));
    return by.length ? [{ standing: "open", by, outcome: a }] : [];
  });
}
