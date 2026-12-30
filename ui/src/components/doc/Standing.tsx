// docqet:implements capability:view-readiness capability:work-out-maturity capability:roll-up-exposure
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import { InlineMarkdown, plainText } from "../markdown/Markdown";
import { ExposureMark, VERDICT_COLORS, VERDICT_NAMES } from "../risk/RiskScore";
import { LeftMark } from "../left/LeftMark";
import { ReadinessMark } from "../Readiness";
import { STABILITY, STABILITY_LEVEL_IDS } from "../stability/stability";
import { decisionHref } from "../Fields";
import { OnLinks, onShown } from "../SubjectLink";
import { Term } from "../term/Term";
import { GuideSummary } from "../guide/FromGuide";
import { Listing, type ListFilter } from "../list/Listing";
import { Section, Stat } from "../shell/layout";
import { STEPS_TAB, StepLift, bestStep, gainText } from "../steps/Steps";
import { RiskItemFigure } from "../left/LeftDoc";
import { docHref } from "../../routes";
import {
  isExposed,
  projectName,
  riskBandOf,
  verdictOf,
  type Capability,
  type CapabilityLevel,
  type Doc,
  type DocqetState,
  type Exposure,
  type OpenOn,
  type Readiness,
  type Verdict,
} from "../../state";
import { plural } from "../names";
import { tabHref } from "./DocPage";
import type { FigureOf } from "../popovers/FigureParts";

/*
 * Where something stands, the same on every page that has a readiness: in
 * its figures, readiness, saying in words how far along its capabilities
 * are, the step that would raise it most and its biggest risk. On its
 * Exposure tab, last, each gap and rated decision behind its exposure, most
 * first.
 */

/* The tab listing what it's exposed to, last. */
export const EXPOSURE_TAB = { id: "exposure", label: "Exposure", term: "exposure" } as const;

/*
 * How far along some capabilities are, in words: how many, at which levels,
 * and how many aren't started, such as "8 capabilities: 6 Prototype, 2 not
 * started", or "7 capabilities, all Prototype".
 */
export function levelsText(levels: CapabilityLevel[]): string {
  const n = levels.length;
  if (!n) return "No capabilities yet";
  const counts = [
    ...STABILITY_LEVEL_IDS.map((id) => ({ n: levels.filter((l) => l === id).length, name: STABILITY[id].name })),
    { n: levels.filter((l) => !l).length, name: "not started" },
  ].filter((c) => c.n);
  const all = plural(n, "capability", "capabilities");
  if (counts.length === 1) return n === 1 ? `1 capability, ${counts[0].name}` : `${all}, all ${counts[0].name}`;
  return `${all}: ${counts.map((c) => `${c.n} ${c.name}`).join(", ")}`;
}

/* A gap's or decision's name, in plain text. */
export const causeName = (cause: OpenOn) => (cause.gap ? cause.gap.name : cause.decision!.name);

/* A gap's or decision's page. */
export const causeHref = (cause: OpenOn) => (cause.gap ? docHref("gap", cause.gap.id) : decisionHref(cause.decision!));

/*
 * Readiness as a header figure: its pie, and how far along its capabilities
 * are, from `readiness.levels`. `levels` false leaves that out, for one
 * capability, whose level has a figure of its own.
 */
export function ReadinessFigure({
  readiness,
  of,
  from,
  href,
  levels = true,
}: {
  readiness: Readiness;
  of: FigureOf;
  from?: string;
  href: string;
  levels?: boolean;
}) {
  return (
    <Stat
      label="Readiness"
      term="readiness"
      value={readiness.percent === null ? "Not started" : <ReadinessMark readiness={readiness} of={of} from={from} inButton />}
      note={levels ? levelsText(readiness.levels) : readiness.percent === null ? "Drafts don't count" : undefined}
      href={href}
    />
  );
}

/* The riskiest gap or rated decision something is exposed to, with a capability it's on. */
export type Riskiest = OpenOn & { capability: Capability };

/*
 * The riskiest gap or rated decision open on some capabilities: the one
 * with the highest risk score, the same on every capability it's on, so it
 * reads the same whoever's readiness is in view. Null when nothing open on
 * them scores above 0. Ties go to the one on the capability exposed most.
 */
export function riskiest(exposure: Exposure): Riskiest | null {
  let best: Riskiest | null = null;
  for (const x of exposure.exposedTo)
    for (const open of x.open) if (open.score > 0 && (!best || open.score > best.score)) best = { ...open, capability: x.capability };
  return best;
}

/*
 * The biggest risk on what a page is about, as a header figure: the
 * riskiest gap or rated decision open on its started capabilities, drawn
 * as a risk is, by name, linking to its page. With nothing started it says
 * so, quietly; with nothing open that counts, it's lit as fine, linking to
 * `href`, its page's exposure unless it says otherwise. `own` says it's one
 * capability's, so the capability isn't named.
 */
export function BiggestRiskFigure({ readiness, exposure, own = false, href }: { readiness: Readiness; exposure: Exposure; own?: boolean; href?: string }) {
  const exposures = href ?? tabHref(EXPOSURE_TAB.id);
  if (readiness.percent === null)
    return <Stat label="Biggest risk" term="risk" value="Not started" note="Nothing started yet, so nothing is at risk" href={exposures} />;
  if (!isExposed(exposure, readiness.gaps, readiness.decisions))
    return <Stat label="Biggest risk" term="risk" value="Nothing open" tone="ok" note="No gaps or rated decisions on it" href={exposures} />;
  const top = riskiest(exposure);
  if (!top) return <Stat label="Biggest risk" term="risk" value="Nothing at stake" tone="ok" note="Everything open on it scores 0" href={exposures} />;
  return <RiskItemFigure score={top.score} item={top} note={`${top.gap ? "Gap" : "Open decision"}${own ? "" : ` on ${top.capability.name}`}`} />;
}

/*
 * The step that would raise readiness most, rolled up or not, as the Steps
 * tab leads with, as a header figure, drawn as a step is: its kind, what it
 * is and what it would add, linking to what it's about. With nothing
 * started, the first thing to start, `start`, if there is one.
 */
export function NextStepFigure({ readiness, start }: { readiness: Readiness; start?: string }) {
  const best = bestStep(readiness);
  const steps = tabHref(STEPS_TAB);
  if (readiness.percent === null)
    return <Stat label="Next step" term="step" value="Start it" note={start ? `Nothing is started: start ${start}` : "Nothing is started yet"} href={steps} />;
  if (!best) return <Stat label="Next step" term="step" value="None" note="Nothing written down would raise it now" href={steps} />;
  return (
    <Stat
      label="Next step"
      term="step"
      value={
        <Box component="span" sx={{ display: "block", width: "100%", minWidth: 0, fontSize: 13.5, fontWeight: 400, letterSpacing: 0 }}>
          <StepLift step={best} figure={gainText(best.gain)} opens={steps} links />
        </Box>
      }
    />
  );
}

/*
 * One gap or rated decision behind an exposure, with its risk, the same on
 * every capability it's on, and the capability it weighs most on.
 */
type ExposureRow = {
  key: string;
  kind: "product-gap" | "technical-gap" | "decision";
  name: string;
  href: string;
  /* The docs it's on, as references. */
  on: string[];
  /* A gap's project, by name, with several showing. */
  project?: string;
  capability: Capability;
  score: number;
  verdict: Verdict;
  text: string;
};

/*
 * Every gap and rated decision open on some started capabilities, their own
 * and those of what they're built on, each once, riskiest first, with the
 * capability it weighs most on: the first it's open on, since those adding
 * most to the exposure come first. The riskiest on a capability leads its
 * exposure, and every one takes its share of what's left of that one's band.
 */
function exposureRows(state: DocqetState, exposure: Exposure): ExposureRow[] {
  const rows = new Map<string, ExposureRow>();
  for (const x of exposure.exposedTo)
    for (const { gap: g, decision: d, score } of x.open) {
      const key = g ? `gap:${g.id}` : `decision:${d!.id}`;
      if (rows.has(key)) continue;
      const rounded = Math.round(score);
      const base = { key, capability: x.capability, score: rounded, verdict: verdictOf(rounded) };
      rows.set(
        key,
        g
          ? {
              ...base,
              kind: g.kind === "technical" ? "technical-gap" : "product-gap",
              name: g.name,
              href: docHref("gap", g.id),
              on: g.on,
              ...(state.projects.length > 1 ? { project: projectName(state, g.project) } : {}),
              text: `${g.name} ${g.id} ${plainText(g.description)}`,
            }
          : { ...base, kind: "decision", name: d!.name, href: decisionHref(d!), on: d!.on, text: `${d!.name} ${d!.id} ${plainText(d!.question)}` },
      );
    }
  return [...rows.values()].sort(byExposure);
}

const byExposure = (a: ExposureRow, b: ExposureRow) => b.score - a.score;

const KIND_FILTER: ListFilter<ExposureRow> = {
  id: "kind",
  label: "Kind",
  values: ["gap", "decision"],
  name: (v) => (v === "gap" ? "Gaps" : "Decisions"),
  of: (r) => (r.kind === "decision" ? r.kind : "gap"),
};

/*
 * The Exposure tab: each gap and rated decision behind something's
 * exposure, as a list, riskiest first, each with what it's on and its
 * verdict, and, at the right, its risk, on the same scale as exposure. The
 * exposure they add up to is beside the title. `of` is what it's of, `here`
 * is the page's own doc, which needn't be named; `own` says it's one
 * capability's, so the capability it weighs most on isn't named.
 */
export function ExposureTab({
  state,
  of,
  readiness,
  exposure,
  here,
  own = false,
}: {
  state: DocqetState;
  of: FigureOf;
  readiness: Readiness;
  exposure: Exposure;
  here?: Doc;
  own?: boolean;
}) {
  const rows = exposureRows(state, exposure);
  return (
    <Section
      title={<Term id="exposure">Exposure</Term>}
      aside={<ExposureMark exposure={exposure} risk={readiness.gaps} decisions={readiness.decisions} of={of} readiness={readiness} named />}
      note={
        own
          ? "Each gap and rated decision on it, its own and those of what it's built on, riskiest first. The riskiest leads its exposure and sets its band, and every one takes its share of what's left of that band, never past it, so closing the riskiest lowers it most."
          : "Each gap and rated decision on its capabilities, riskiest first, its risk the same on each. Each capability's exposure is led by the riskiest on it, with every one taking its share of what's left of that one's band, and each capability counts by what its level declares, so risk counts for more on more stable work."
      }
    >
      <Listing
        rows={rows}
        rowKey={(r) => r.key}
        href={(r) => r.href}
        of={{ one: "gap or decision", many: "gaps and decisions" }}
        title={null}
        search={(r) => r.text}
        filters={[KIND_FILTER]}
        orders={[{ id: "exposure", name: "Riskiest first", sort: byExposure }]}
        item={(r) => ({
          lead: <LeftMark kind={r.kind} size={16} />,
          title: <InlineMarkdown text={r.name} />,
          meta: (
            <>
              {r.kind === "decision" ? "Decision" : r.kind === "technical-gap" ? "Technical gap" : "Product gap"}
              {r.project ? ` in ${r.project}` : null}
              {onShown(state, r.on, here).length ? (
                <>
                  {" on "}
                  <OnLinks state={state} on={r.on} here={here} quiet />
                </>
              ) : null}
              {" · "}
              <Tooltip title={<GuideSummary of={`verdict/${r.verdict}`} />}>
                <Box component="span" sx={{ color: VERDICT_COLORS[r.verdict] }}>
                  {VERDICT_NAMES[r.verdict].name.toLowerCase()}
                </Box>
              </Tooltip>
              {own ? null : (
                <>
                  {" · weighs most on "}
                  <a href={docHref("capability", r.capability.id)}>{r.capability.name}</a>
                </>
              )}
            </>
          ),
          figure: (
            <Box component="span" sx={{ display: "inline-grid", gridTemplateColumns: "120px 40px", alignItems: "center", columnGap: 1.5 }}>
              <ShareBar percent={r.score} />
              <Box component="span" sx={{ fontVariantNumeric: "tabular-nums", fontWeight: r.score > 0 ? 700 : 500, textAlign: "right" }}>
                {r.score}
              </Box>
            </Box>
          ),
        })}
        leadWidth={24}
        figureWidth={172}
        empty={readiness.percent === null ? "Nothing in it is started, so nothing is exposed." : "Nothing open on it counts: no gaps and no rated decisions."}
      />
    </Section>
  );
}

/* A risk or an exposure, 0 to 100, as a bar filled in the color of the band it falls in. */
export function ShareBar({ percent }: { percent: number }) {
  const band = riskBandOf(percent);
  return (
    <Box component="span" aria-hidden sx={{ position: "relative", height: 6, borderRadius: 3, bgcolor: "divider", overflow: "hidden" }}>
      <Box component="span" sx={{ position: "absolute", inset: 0, width: `${Math.min(100, percent)}%`, bgcolor: VERDICT_COLORS[band.id], borderRadius: 3 }} />
    </Box>
  );
}
