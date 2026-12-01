import { DecisionList } from "../Fields";
import { LeftLabel } from "../left/LeftMark";
import {
  decisionsById,
  inRiskOrder,
  type Readiness,
  type Capability,
  type Decision,
  type Doc,
  type DocqetState,
  type Gap,
  type RiskAcross,
  type Step,
  type TechnicalDoc,
} from "../../state";
import { someOf } from "../../model";
import { GapRows, LeftFigure } from "../risk/GapRows";
import { Section, Stat } from "../shell/layout";
import { StepsList } from "../steps/Steps";
import Box from "@mui/material/Box";
import { type DocGo } from "./DocPage";
import { tabHref } from "./DocPage";
import { cardSx } from "./DocPage";

/* A gap, and for a technical one under a capability, the mechanism or component it's on. */
export type OpenGap = { gap: Gap; on?: TechnicalDoc };

/* What's open about something: its open decisions and its gaps, each once, the gaps riskiest first. */
export type OpenHere = { decisions: Decision[]; gaps: OpenGap[]; risk: RiskAcross<Gap> };

/*
 * What's open across some capabilities, with the open decisions on `own`,
 * the doc they're under, such as a feature, area or persona, first. A
 * decision or gap on several of them is one, so it counts once. With
 * `technical` false, as for a persona, only gaps someone using the product
 * would notice. Its risk is from `readiness`, theirs, whose gaps are every
 * gap on them, each scored on them.
 */
export function openAcross(state: DocqetState, capabilities: Capability[], readiness: Readiness, own?: { decisions: string[] }, technical = true): OpenHere {
  const decisions = new Set([...(own?.decisions ?? []), ...capabilities.flatMap((c) => c.decisions)]);
  const gaps = new Map<string, OpenGap>();
  for (const c of capabilities) {
    for (const gap of c.open.gaps) gaps.set(gap.id, { gap });
    if (technical) for (const { gap, on } of c.open.technical) gaps.set(gap.id, { gap, on });
  }
  return {
    decisions: decisionsById(state, [...decisions]),
    gaps: inRiskOrder([...gaps.values()], (g) => g.gap),
    risk: someOf(readiness.gaps, (g) => gaps.has(g.id)),
  };
}

export const openTotal = (open: OpenHere) => open.decisions.length + open.gaps.length;

/* What's open, as a figure in a mechanism's or component's header: the gap and decision marks with their counts, and the highest risk. It links to the tab that lists them. */
export function OpenStat({ open, of, tab }: { open: OpenHere; of: string; tab: string }) {
  return (
    <Stat
      label="Gaps and decisions"
      term="gap"
      value={<LeftFigure gaps={open.gaps.map((g) => g.gap)} decisions={open.decisions.length} risk={open.risk} of={of} />}
      tone={openTotal(open) ? undefined : "ok"}
      href={tabHref(tab)}
    />
  );
}

/*
 * What's open: open decisions, each with what it's on, then gaps, riskiest
 * first, under a page's steps. `here` is the page's own doc, which needn't
 * be named. With nothing open, it says so in a line.
 */
export function OpenTab({ open: left, here, nothing, also = false, ...go }: DocGo & { open: OpenHere; here?: Doc; nothing?: string; also?: boolean }) {
  const { state } = go;
  if (!openTotal(left))
    return (
      <Box
        component="p"
        sx={{
          px: 2.5,
          py: 2.25,
          fontSize: 14,
          color: "success.main",
          bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.success.main} 7%, transparent)`,
          border: 1,
          borderColor: (t) => `color-mix(in srgb, ${t.vars.palette.success.main} 22%, transparent)`,
          borderRadius: "10px",
        }}
      >
        {nothing ?? "Nothing open: no open decisions or gaps are written down."}
      </Box>
    );
  return (
    <>
      {left.decisions.length ? (
        <Section
          title={also ? "Other open decisions" : <LeftLabel kind="decision" size={16} />}
          count={left.decisions.length}
          note={also ? "Not settled yet, but answering them wouldn't raise readiness now." : "Questions not settled yet: each answer changes what's intended."}
        >
          <Box sx={cardSx}>
            <DecisionList decisions={left.decisions} here={here} go={go} />
          </Box>
        </Section>
      ) : null}
      {left.gaps.length ? (
        <Section
          title={
            <LeftLabel kind="product-gap" term="gap" size={16}>
              {also ? "Other gaps" : "Gaps"}
            </LeftLabel>
          }
          count={left.gaps.length}
          note={
            also
              ? "Open, but closing them wouldn't raise readiness now. By risk, worst first; open a score to see how it's worked out."
              : "By risk, worst first. The acceptable are folded; open a score to see how it's worked out."
          }
        >
          <GapRows state={state} rows={left.gaps} here={here} />
        </Section>
      ) : null}
    </>
  );
}

/* The gaps and decisions some steps close or answer, by ID. */
function steppedOn(readiness: Readiness): { gaps: Set<string>; decisions: Set<string> } {
  const gaps = new Set<string>();
  const decisions = new Set<string>();
  const walk = (s: Step) => {
    if (s.kind !== "close" && s.kind !== "close-several" && s.kind !== "answer" && s.kind !== "answer-several") return;
    if (s.gap) gaps.add(s.gap.id);
    if (s.decision) decisions.add(s.decision.id);
    s.steps.forEach(walk);
  };
  readiness.steps.forEach(walk);
  return { gaps, decisions };
}

/*
 * A page's steps tab: what would raise its readiness, most first, then
 * what's open on it that no step closes or answers, so each gap and
 * decision shows once. With nothing open, it says so, but only once
 * something's started, since nothing open on what isn't started says
 * nothing.
 */
export function StepsTab({
  readiness,
  forRef,
  open,
  here,
  nothing,
  ...go
}: DocGo & { state: DocqetState; readiness: Readiness; forRef: string | null; open: OpenHere; here?: Doc; nothing?: string }) {
  const { gaps, decisions } = steppedOn(readiness);
  const rest: OpenHere = {
    decisions: open.decisions.filter((d) => !decisions.has(d.id)),
    gaps: open.gaps.filter((g) => !gaps.has(g.gap.id)),
    risk: open.risk,
  };
  return (
    <>
      <StepsList state={go.state} readiness={readiness} forRef={forRef} here={here} />
      {openTotal(rest) ? (
        <OpenTab {...go} open={rest} here={here} also />
      ) : !openTotal(open) && readiness.percent !== null ? (
        <OpenTab {...go} open={open} here={here} nothing={nothing} />
      ) : null}
    </>
  );
}
