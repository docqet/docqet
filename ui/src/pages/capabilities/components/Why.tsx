// docqet:implements capability:readiness
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { InlineMarkdown } from "../../../components/markdown/Markdown";
import { LeftMark } from "../../../components/left/LeftMark";
import { VERDICT_COLORS, VERDICT_NAMES } from "../../../components/risk/RiskScore";
import { SubjectLink } from "../../../components/SubjectLink";
import { decisionHref } from "../../../components/Fields";
import { STABILITY, levelName } from "../../../components/stability/stability";
import { tabHref } from "../../../components/doc/DocPage";
import { ReadinessWhy, ShareBar, WhyPart, WhySection, causeHref, causeName, drivesTagSx, exposureCause } from "../../../components/doc/Standing";
import { docHref } from "../../../routes";
import {
  exposureText,
  heldDecisions,
  isExposed,
  nextLevel,
  subjectOf,
  type Capability,
  type DocqetState,
  type ExposedTo,
  type Gap,
  type HeldDecision,
  type Step,
  type Verdict,
} from "../../../state";

/*
 * Why a capability stands where it does: its readiness, from its maturity
 * and exposure; its stability, from its level and the rubric; and its
 * exposure, from everything open on it, the riskiest picked out, since only
 * that one counts. The figures themselves are in the header: readiness and
 * stability link to their parts here, and what drags it most to the gap or
 * decision itself, which the exposure part puts beside the rest.
 */
export function CapabilityWhy({
  state,
  capability,
  best,
  rubric,
  adds,
}: {
  state: DocqetState;
  capability: Capability;
  /* The step that would raise readiness most, if any. */
  best: Step | null;
  /* How many of its level's outcomes it meets, of how many, or null with no rubric or for a draft. */
  rubric: { met: number; count: number; notMet: number } | null;
  /* How many outcomes the next level adds. */
  adds: number;
}) {
  const level = capability.stability;
  const next = nextLevel(level);
  return (
    <WhySection>
      <ReadinessWhy readiness={capability.readiness} best={best} maturityPart="stability" />
      <WhyPart part="stability" term="stability" label="Stability">
        <p>
          {level ? `${STABILITY[level].name}: ${STABILITY[level].stability}. ` : "A draft: declared, and not started, so it claims nothing. "}
          {level ? `A capability's maturity is its level's score, ${Math.round(capability.readiness.maturity ?? 0)}%. ` : ""}
          {rubric ? (
            <>
              It meets <a href={tabHref("stability")}>{`${rubric.met} of ${rubric.count}`}</a> of the outcomes {levelName(level)} expects
              {rubric.notMet ? `, with ${rubric.notMet} not met` : ""}.{" "}
            </>
          ) : null}
          {next ? `${STABILITY[next].name} would add ${adds} more.` : level ? "GA is the top level." : null}
        </p>
      </WhyPart>
      <ExposureBreakdown state={state} capability={capability} />
    </WhySection>
  );
}

/*
 * Everything open on a capability that it's exposed to, its own and what
 * it's built on or sits in, riskiest first, each as its share of the most
 * the capability could be exposed to. The riskiest is picked out as what
 * its exposure comes from, since only that one counts, and a tie says that
 * closing it alone wouldn't lower it. Why an acceptable gap can still mean
 * moderate exposure is said in so many words: the verdict is on the scale
 * every gap shares, and exposure on this capability's level.
 */
function ExposureBreakdown({ state, capability }: { state: DocqetState; capability: Capability }) {
  const { exposure, readiness } = capability;
  const cause = exposureCause(exposure);
  if (!cause || !isExposed(exposure, readiness.gaps, readiness.decisions)) {
    return (
      <WhyPart part="exposure" term="exposure" label="Exposure" wide>
        <p>{readiness.percent === null ? "A draft isn't exposed to anything." : "Nothing open on it counts: no gaps, and no rated decisions."}</p>
      </WhyPart>
    );
  }
  const rows = exposedRows(state, capability);
  const level = capability.stability ? STABILITY[capability.stability].name : "";
  const key = causeKey(cause);
  const tie = cause.tied ? rows.find((r) => r.key !== key && r.raw === cause.raw) : undefined;
  return (
    <WhyPart part="exposure" term="exposure" label="Exposure" wide>
      <p>
        It comes from its riskiest {cause.gap ? "gap" : "decision"},{" "}
        <Box component="a" href={causeHref(cause)} sx={{ fontWeight: 600 }}>
          <InlineMarkdown text={causeName(cause)} />
        </Box>
        , which scores {round(cause.raw)} of the {round(cause.most)} a {level} could be exposed to at most: a certain, damaging gap reaching everyone that
        breaks a claim its level makes. Only the riskiest counts, so closing the others won&rsquo;t lower it until this one is closed.
      </p>
      {tie ? (
        <Box component="p" sx={{ color: "warning.main !important" }}>
          <InlineMarkdown text={tie.name} /> scores the same, so closing either alone won&rsquo;t lower it.
        </Box>
      ) : null}
      <Box component="ul" sx={rowsSx}>
        {rows.map((r) => {
          const drives = r.key === key;
          const percent = (r.raw / cause.most) * 100;
          return (
            <Box component="li" key={r.key} className={drives ? "drives" : undefined}>
              <LeftMark kind={r.kind} size={16} />
              <Box sx={{ minWidth: 0 }}>
                <Box component="a" href={r.href} sx={{ fontWeight: 600, color: "inherit !important", "&:hover": { color: "primary.main !important" } }}>
                  <InlineMarkdown text={r.name} />
                </Box>
                <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75, mt: "2px", fontSize: 12.5, color: "text.secondary" }}>
                  {drives ? (
                    <Box component="span" sx={drivesTagSx}>
                      Drives exposure
                    </Box>
                  ) : null}
                  <span>on</span>
                  <SubjectLink state={state} type={r.on.type} id={r.on.id} quiet />
                  <Tooltip title={VERDICT_NAMES[r.verdict].means}>
                    <Box component="span" sx={{ color: VERDICT_COLORS[r.verdict] }}>
                      · {VERDICT_NAMES[r.verdict].name.toLowerCase()}, risk {r.score}
                    </Box>
                  </Tooltip>
                </Box>
              </Box>
              <ShareBar percent={percent} />
              <Box component="span" sx={{ fontVariantNumeric: "tabular-nums", fontWeight: drives ? 700 : 500, textAlign: "right" }}>
                {exposureText(percent)}
              </Box>
            </Box>
          );
        })}
      </Box>
      <Box component="p" sx={{ fontSize: 12.5 }}>
        Each bar is a share of the most a {level} could be exposed to, {round(cause.most)}. A gap&rsquo;s verdict and risk are on the scale every gap shares,
        from Prototype to GA, so on a {level} even an acceptable gap can be a large share of what it could be exposed to.
      </Box>
    </WhyPart>
  );
}

type Row = {
  key: string;
  kind: "product-gap" | "technical-gap" | "decision";
  name: string;
  href: string;
  on: { type: string; id: string };
  raw: number;
  score: number;
  verdict: Verdict;
};

const causeKey = (cause: ExposedTo) => (cause.gap ? cause.gap.id : decisionHref(cause.decision!));

/* Every gap and rated decision scored on the capability, riskiest first, with its raw score there. */
function exposedRows(state: DocqetState, capability: Capability): Row[] {
  const gaps = capability.readiness.gaps.items.flatMap(({ item }): Row[] => {
    const on = item.risk.on.find((o) => o.capability.id === capability.id);
    return on ? [gapRow(item, on.raw, on.score)] : [];
  });
  const decisions = heldDecisions(state).flatMap((h): Row[] => {
    const on = h.decision.risk?.on.find((o) => o.capability.id === capability.id);
    return on && h.decision.risk ? [decisionRow(h, on.raw, on.score, h.decision.risk.verdict)] : [];
  });
  return [...gaps, ...decisions].sort((a, b) => b.raw - a.raw);
}

function gapRow(gap: Gap, raw: number, score: number): Row {
  const on = subjectOf(gap);
  const technical = on.type === "mechanism" || on.type === "component";
  return {
    key: gap.id,
    kind: technical ? "technical-gap" : "product-gap",
    name: gap.name,
    href: docHref("gap", gap.id),
    on,
    raw,
    score,
    verdict: gap.risk.verdict,
  };
}

function decisionRow(h: HeldDecision, raw: number, score: number, verdict: Verdict): Row {
  const href = decisionHref(h);
  return { key: href, kind: "decision", name: h.decision.question, href, on: { type: h.on.kind, id: h.on.doc.id }, raw, score, verdict };
}

const round = (n: number) => String(Math.round(n * 10) / 10);

/* Rows with each one's mark first, then what, a share bar and the share. */
const rowsSx: SystemStyleObject<Theme> = {
  display: "flex",
  flexDirection: "column",
  mx: -1,
  "& > li": {
    display: "grid",
    gridTemplateColumns: "auto minmax(0, 1fr) minmax(80px, 160px) 44px",
    alignItems: "center",
    columnGap: 1.5,
    px: 1,
    py: 1,
    borderRadius: "8px",
    borderBottom: 1,
    borderColor: "divider",
  },
  "& > li:last-of-type": { borderBottom: 0 },
  "& > li.drives": { bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.warning.main} 9%, transparent)`, borderColor: "transparent" },
};
