import type { ReactNode } from "react";
import { Stat } from "../shell/layout";
import { RiskItemFigure } from "../left/LeftDoc";
import type { Gap } from "../../state";

/*
 * The two figures that lead a rule's page: how many things keep to it, and
 * how many of those with evidence; and the riskiest known gap that says it
 * isn't held yet.
 */

/* What keeps to it, in a few words, with how much of it has evidence. Nothing keeping to it is a warning. */
export function KeptByStat({ value, kept, evidenced, href }: { value: ReactNode; kept: number; evidenced: number; href?: string }) {
  return (
    <Stat
      label="Kept by"
      value={kept ? value : "Nothing yet"}
      note={
        !kept
          ? "Nothing says it keeps to it"
          : !evidenced
            ? "On trust: nothing points at it as evidence"
            : evidenced === kept
              ? kept === 1
                ? "With evidence"
                : "All with evidence"
              : `${evidenced} of ${kept} with evidence`
      }
      tone={kept ? undefined : "warn"}
      href={kept ? href : undefined}
    />
  );
}

/*
 * The riskiest known gap that says it isn't held, drawn as a risk is, by
 * name, with how many of those that follow it don't hold it yet, in words.
 * Only a gap can say a rule isn't held, so these are all gaps.
 */
export function KnownRiskFigure({ gaps, notHeld }: { gaps: Gap[]; notHeld: string }) {
  if (!gaps.length) return <Stat label="Biggest risk" term="risk" value="None" tone="ok" note="No gap says it isn't held" />;
  const top = gaps.reduce((a, b) => (b.risk.score > a.risk.score ? b : a));
  return <RiskItemFigure score={top.risk.score} item={{ gap: top, decision: null }} note={`Known gap · not held yet by ${notHeld}`} />;
}
