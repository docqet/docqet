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
  type TechnicalDoc,
} from "../../state";
import { someOf } from "../../model";
import { LeftFigure } from "../risk/GapRows";
import { RISK_FILTERS, decisionItem, decisionRows, gapOrders, gapRows, riskColumns, riskOrders } from "../risk/RiskList";
import { Listing } from "../list/Listing";
import { Section, Stat, type TabDef } from "../shell/layout";
import { Term } from "../term/Term";
import { StepsList } from "../steps/Steps";
import { tabHref } from "./DocPage";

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

/* The tabs listing what's open, each when there's any. */
export const GAPS_TAB = "gaps";
export const DECISIONS_TAB = "decisions";

export function openTabs(open: OpenHere): TabDef[] {
  return [
    ...(open.gaps.length ? [{ id: GAPS_TAB, label: "Gaps", term: "gap" as const, count: open.gaps.length }] : []),
    ...(open.decisions.length ? [{ id: DECISIONS_TAB, label: "Decisions", term: "open-decision" as const, count: open.decisions.length }] : []),
  ];
}

const GAPS_OF = { one: "gap", many: "gaps", eyebrow: "What's at stake in this gap" };

/* A page's Gaps tab: its gaps as the Gaps page shows them, a table to compare their risk, each scored where it scores highest. */
export function GapsTab({ state, open, here }: { state: DocqetState; open: OpenHere; here?: Doc }) {
  return (
    <Section
      title={<Term id="gap">Gaps</Term>}
      note="What's written down as missing, product or technical, riskiest first: what's at stake in leaving each open, and what it's on. Open a score to see how it's worked out."
    >
      <Listing
        rows={gapRows(
          state,
          open.gaps.map((g) => g.gap),
        )}
        rowKey={(r) => r.key}
        href={(r) => r.href}
        of={GAPS_OF}
        title={null}
        search={(r) => r.text}
        filters={RISK_FILTERS}
        orders={gapOrders(state)}
        columns={riskColumns(state, GAPS_OF, here)}
        empty="No gaps written down."
      />
    </Section>
  );
}

/* A page's Decisions tab: its open decisions as the Decisions page shows them, a list to read each question, riskiest first. */
export function DecisionsTab({ state, open, here }: { state: DocqetState; open: OpenHere; here?: Doc }) {
  return (
    <Section
      title={<Term id="open-decision">Decisions</Term>}
      note="Questions about what's intended that nobody has answered yet, riskiest first: each answer changes what's intended."
    >
      <Listing
        rows={decisionRows(state, open.decisions)}
        rowKey={(r) => r.key}
        href={(r) => r.href}
        of={{ one: "open decision", many: "open decisions" }}
        title={null}
        search={(r) => r.text}
        filters={RISK_FILTERS}
        orders={riskOrders(state)}
        item={decisionItem(state, here)}
        leadWidth={58}
        empty="No open decisions written down."
      />
    </Section>
  );
}

/* A page's Steps tab: what would raise its readiness, most first. What's open is on its own tabs. */
export function StepsTab({ state, readiness, forRef, here }: { state: DocqetState; readiness: Readiness; forRef: string | null; here?: Doc }) {
  return <StepsList state={state} readiness={readiness} forRef={forRef} here={here} />;
}
