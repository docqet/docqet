import { DecisionList, decisionHref } from "../Fields";
import { LeftLabel } from "../left/LeftMark";
import { NAMES } from "../names";
import { TechnicalLink } from "../Technical";
import {
  inRiskOrder,
  openDecisions,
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
import { docHref } from "../../routes";
import { Section, Stat } from "../shell/layout";
import { STEPS_TAB, StepsList } from "../steps/Steps";
import Box from "@mui/material/Box";
import { type DocGo } from "./DocPage";
import { tabHref } from "./DocPage";
import { CapabilityLink, Crumb, cardSx } from "./DocPage";

/* Something that holds open decisions, with what it is. */
export type Holder = { kind: "area" | "feature" | "capability" | "mechanism" | "component"; doc: Doc };

/* A gap, and for a technical one under a capability, the mechanism or component it's on. */
export type OpenGap = { gap: Gap; on?: TechnicalDoc };

/* What's open about something: what holds open decisions, how many, and its gaps, each once, riskiest first. */
export type OpenHere = { holders: Holder[]; decisions: number; gaps: OpenGap[]; risk: RiskAcross<Gap> };

/*
 * What's open across some capabilities, with the open decisions of `own`,
 * the feature or area they're under, first. A technical gap on what several
 * of them are built on is one gap, so it counts once. With `technical` false,
 * as for a persona, only what someone using the product would notice. Its
 * risk is from `readiness`, theirs, whose gaps are every gap on them, each
 * scored on them.
 */
export function openAcross(capabilities: Capability[], readiness: Readiness, own?: Holder, technical = true): OpenHere {
  const holders = [...(own ? [own] : []), ...capabilities.map((doc): Holder => ({ kind: "capability", doc }))].filter((h) => openDecisions(h.doc).length);
  const gaps = new Map<string, OpenGap>();
  for (const c of capabilities) {
    for (const gap of c.open.gaps) gaps.set(gap.id, { gap });
    if (technical) for (const { gap, on } of c.open.technical) gaps.set(gap.id, { gap, on });
  }
  return {
    holders,
    decisions: holders.reduce((n, h) => n + openDecisions(h.doc).length, 0),
    gaps: inRiskOrder([...gaps.values()], (g) => g.gap),
    risk: someOf(readiness.gaps, (g) => gaps.has(g.id)),
  };
}

export const openTotal = (open: OpenHere) => open.decisions + open.gaps.length;

/* What's open, as a figure in a mechanism's or component's header: the gap and decision marks with their counts, and the highest risk. It links to the tab that lists them. */
export function OpenStat({ open, of, tab }: { open: OpenHere; of: string; tab: string }) {
  return (
    <Stat
      label="Gaps and decisions"
      term="gap"
      value={<LeftFigure gaps={open.gaps.map((g) => g.gap)} decisions={open.decisions} risk={open.risk} of={of} />}
      tone={openTotal(open) ? undefined : "ok"}
      href={tabHref(tab)}
    />
  );
}

/* What a decision is on, as a link to its page. */
export function HolderLink({ holder }: { holder: Holder }) {
  const { kind, doc } = holder;
  if (kind === "mechanism" || kind === "component") return <TechnicalLink doc={doc as TechnicalDoc} />;
  if (kind === "capability") return <CapabilityLink capability={doc as Capability} tab={STEPS_TAB} />;
  return (
    <Crumb href={docHref(kind, doc.id)} icon={NAMES[kind].icon}>
      {doc.name}
    </Crumb>
  );
}

/* A decision as steps and open lists tell them apart: what it's on, and its question. */
const decisionId = (holder: Holder, decision: Decision) => `${holder.kind}:${holder.doc.id}|${decision.question}`;

/* A holder's open decisions, from each of its sources, each linked to its own page, less those `skip` names. */
export function OpenDecisions({ holder, skip, ...go }: DocGo & { holder: Holder; skip?: Set<string> }) {
  return (
    <>
      {holder.doc.from.map((f, i) => {
        const open = (f.decisions ?? []).filter((d) => !skip?.has(decisionId(holder, d)));
        return open.length ? <DecisionList key={i} from={f} decisions={open} go={go} hrefOf={(decision) => decisionHref({ decision, on: holder })} /> : null;
      })}
    </>
  );
}

/*
 * What's open: open decisions, under what each is on, then gaps, riskiest
 * first, under a page's steps or on a technical doc's own tab. `here`
 * is the page's own doc, which needn't be named. With nothing open, it says
 * so in a line.
 */
export function OpenTab({
  open: left,
  here,
  nothing,
  skip,
  also = false,
  ...go
}: DocGo & { open: OpenHere; here?: Doc; nothing?: string; skip?: Set<string>; also?: boolean }) {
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
      {left.decisions ? (
        <Section
          title={also ? "Other open decisions" : <LeftLabel kind="decision" size={16} />}
          count={left.decisions}
          note={also ? "Not settled yet, but answering them wouldn't raise readiness now." : "Questions not settled yet: each answer changes what's intended."}
        >
          <Box sx={cardSx}>
            {/* Each one's open decisions under what they're on, a group apiece. */}
            {left.holders.map((h) => (
              <Box key={`${h.kind}:${h.doc.id}`} sx={{ "& + &": { mt: 1.75, pt: 1.5, borderTop: 1, borderColor: "divider" } }}>
                {h.doc !== here ? (
                  <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 8px", mb: 0.5, fontSize: 13, fontWeight: 550 }}>
                    <HolderLink holder={h} />
                  </Box>
                ) : null}
                <OpenDecisions {...go} holder={h} skip={skip} />
              </Box>
            ))}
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

/* The gaps and decisions some steps close or answer, by gap ID and by what each decision is on and its question. */
function steppedOn(readiness: Readiness): { gaps: Set<string>; decisions: Set<string> } {
  const gaps = new Set<string>();
  const decisions = new Set<string>();
  const walk = (s: Step) => {
    if (s.kind !== "close" && s.kind !== "close-several" && s.kind !== "answer" && s.kind !== "answer-several") return;
    if (s.gap) gaps.add(s.gap.id);
    if (s.decision) decisions.add(decisionId(s.decision.on, s.decision.decision));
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
  const holders = open.holders.filter((h) => openDecisions(h.doc).some((d) => !decisions.has(decisionId(h, d))));
  const rest: OpenHere = {
    holders,
    decisions: holders.reduce((n, h) => n + openDecisions(h.doc).filter((d) => !decisions.has(decisionId(h, d))).length, 0),
    gaps: open.gaps.filter((g) => !gaps.has(g.gap.id)),
    risk: open.risk,
  };
  return (
    <>
      <StepsList state={go.state} readiness={readiness} forRef={forRef} here={here} />
      {openTotal(rest) ? (
        <OpenTab {...go} open={rest} here={here} skip={decisions} also />
      ) : !openTotal(open) && readiness.percent !== null ? (
        <OpenTab {...go} open={open} here={here} nothing={nothing} />
      ) : null}
    </>
  );
}
