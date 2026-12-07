// docqet:implements capability:view-readiness capability:work-out-maturity capability:roll-up-exposure
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { InlineMarkdown, plainText } from "../markdown/Markdown";
import { RISK_BAND_COLORS } from "../risk/RiskRing";
import { VERDICT_COLORS, VERDICT_NAMES } from "../risk/RiskScore";
import { LeftMark } from "../left/LeftMark";
import { ReadinessMark } from "../Readiness";
import { STABILITY, STABILITY_LEVEL_IDS } from "../stability/stability";
import { decisionHref } from "../Fields";
import { OnLinks, onShown } from "../SubjectLink";
import { Term } from "../term/Term";
import { Listing, type ListFilter } from "../list/Listing";
import { Section, Stat } from "../shell/layout";
import { STEPS_TAB, gainText, stepWords } from "../steps/Steps";
import { docHref } from "../../routes";
import {
  RISK_BANDS,
  exposureText,
  isExposed,
  projectName,
  verdictOf,
  type Capability,
  type CapabilityLevel,
  type Doc,
  type DocqetState,
  type ExposedTo,
  type Exposure,
  type Readiness,
  type RiskOn,
  type Verdict,
} from "../../state";
import { plural } from "../names";
import { tabHref } from "./DocPage";

/*
 * Where something stands, the same on every page that has a readiness: in
 * its header, readiness, saying in words how far along its capabilities
 * are, and beside it the cards its kind needs, such as what drags readiness
 * most and the step that would raise it most. On its Exposure tab, last,
 * each gap and rated decision behind its exposure, most first.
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

/* What some capabilities' exposure comes from most: the capability that adds most, and its riskiest gap or decision. */
export const exposureCause = (exposure: Exposure): ExposedTo | null => exposure.exposedTo[0] ?? null;

/* What a capability is exposed to, in plain text. */
export const causeName = (cause: ExposedTo) => (cause.gap ? cause.gap.name : cause.decision!.name);

/* Where what a capability is exposed to is, its page. */
export const causeHref = (cause: ExposedTo) => (cause.gap ? docHref("gap", cause.gap.id) : decisionHref(cause.decision!));

/*
 * Readiness as a header figure: its pie, and how far along its capabilities
 * are, from `readiness.levels`. `levels` false leaves that out, for one
 * capability, whose level has a figure of its own.
 */
export function ReadinessFigure({ readiness, of, href, levels = true }: { readiness: Readiness; of: string; href: string; levels?: boolean }) {
  return (
    <Stat
      label="Readiness"
      term="readiness"
      value={readiness.percent === null ? "Not started" : <ReadinessMark readiness={readiness} of={of} inButton />}
      note={levels ? levelsText(readiness.levels) : readiness.percent === null ? "Drafts don't count" : undefined}
      href={href}
    />
  );
}

/*
 * What drags readiness most, as a header figure: the gap or decision that
 * exposes it most, by name, saying what it's on and the exposure it costs,
 * linking to its own page. With nothing started it says so, quietly; with
 * nothing open that counts, it's lit as fine. `own` says it's one
 * capability's, so the capability isn't named. `label` names it for a page
 * where it's a risk to something, such as a constraint.
 */
export function DragFigure({
  readiness,
  exposure,
  href,
  own = false,
  label = "Biggest drag",
}: {
  readiness: Readiness;
  exposure: Exposure;
  href: string;
  own?: boolean;
  label?: string;
}) {
  const exposed = isExposed(exposure, readiness.gaps, readiness.decisions);
  const cause = exposureCause(exposure);
  if (readiness.percent === null) return <Stat label={label} term="exposure" value="Not started" note="Nothing started yet, so nothing drags it" href={href} />;
  if (!exposed || !cause) return <Stat label={label} term="exposure" value="Nothing open" tone="ok" note="No gaps or rated decisions on it" href={href} />;
  return (
    <Stat
      label={label}
      term="exposure"
      value={
        <span className="stat-name">
          <InlineMarkdown text={causeName(cause)} />
        </span>
      }
      note={
        <>
          {cause.gap ? "Gap" : "Decision"}
          {own ? "" : ` on ${cause.capability.name}`} · costs {exposureText(exposure.percent ?? 0)} exposure
          {exposure.band ? `, ${exposure.band.name}` : ""}
          {cause.tied ? " · tied with another" : ""}
        </>
      }
      href={causeHref(cause)}
    />
  );
}

/*
 * The step that would raise readiness most, as a header figure: what it
 * adds, and what it is, linking to the steps. With nothing started, the
 * first thing to start, `start`, if there is one.
 */
export function NextStepFigure({ readiness, start }: { readiness: Readiness; start?: string }) {
  const best = readiness.steps[0] ?? null;
  const steps = tabHref(STEPS_TAB);
  if (readiness.percent === null)
    return <Stat label="Next step" term="step" value="Start it" note={start ? `Nothing is started: start ${start}` : "Nothing is started yet"} href={steps} />;
  if (!best) return <Stat label="Next step" term="step" value="None" note="Nothing written down would raise it now" href={steps} />;
  return <Stat label="Next step" term="step" value={gainText(best.gain)} note={stepWords(best)} href={steps} />;
}

/* One gap or rated decision behind an exposure: where its share is highest, and whether it's what some capability's exposure comes from. */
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
  percent: number;
  score: number;
  verdict: Verdict;
  drives: boolean;
  text: string;
};

/*
 * Every gap and rated decision on some started capabilities, their own and
 * those of what they're built on, each at its highest share of the most a
 * capability it's on could be exposed to, most first, then riskiest. One
 * that's a capability's riskiest drives exposure, since only that one counts
 * there, as does one that ties it.
 */
function exposureRows(state: DocqetState, readiness: Readiness, exposure: Exposure): ExposureRow[] {
  const most = new Map(exposure.exposedTo.map((x) => [x.capability.id, x.most]));
  /* What a capability's exposure comes from, and, where another ties it, that one too, since closing either alone won't lower it. */
  const drives = (key: string, on: RiskOn[]) =>
    exposure.exposedTo.some(
      (x) =>
        key === (x.gap ? `gap:${x.gap.id}` : `decision:${x.decision!.id}`) ||
        (x.tied && on.some((o) => o.capability.id === x.capability.id && o.raw === x.raw)),
    );
  const highest = (on: RiskOn[]) =>
    on
      .filter((o) => most.has(o.capability.id))
      .map((o) => ({ on: o, percent: (o.raw / most.get(o.capability.id)!) * 100 }))
      .sort((a, b) => b.percent - a.percent || b.on.score - a.on.score)[0];
  const row = (key: string, base: Omit<ExposureRow, "key" | "capability" | "percent" | "score" | "verdict" | "drives">, on: RiskOn[]): ExposureRow[] => {
    const h = highest(on);
    return h
      ? [{ ...base, key, capability: h.on.capability, percent: h.percent, score: h.on.score, verdict: verdictOf(h.on.score), drives: drives(key, on) }]
      : [];
  };
  const gaps = [...new Map(readiness.gaps.items.map((i) => [i.item.id, i.item])).values()].flatMap((g) =>
    row(
      `gap:${g.id}`,
      {
        kind: g.kind === "technical" ? "technical-gap" : "product-gap",
        name: g.name,
        href: docHref("gap", g.id),
        on: g.on,
        ...(state.projects.length > 1 ? { project: projectName(state, g.project) } : {}),
        text: `${g.name} ${g.id} ${plainText(g.description)}`,
      },
      g.risk.on,
    ),
  );
  const decisions = state.decisions.flatMap((d) =>
    d.risk && d.impact && d.likelihood && d.reach
      ? row(
          `decision:${d.id}`,
          { kind: "decision", name: d.name, href: decisionHref(d), on: d.on, text: `${d.name} ${d.id} ${plainText(d.question)}` },
          d.risk.on,
        )
      : [],
  );
  return [...gaps, ...decisions].sort(byExposure);
}

const byExposure = (a: ExposureRow, b: ExposureRow) => b.percent - a.percent || b.score - a.score;

const KIND_FILTER: ListFilter<ExposureRow> = {
  id: "kind",
  label: "Kind",
  values: ["gap", "decision"],
  name: (v) => (v === "gap" ? "Gaps" : "Decisions"),
  of: (r) => (r.kind === "decision" ? "decision" : "gap"),
};

/*
 * The Exposure tab: each gap and rated decision behind something's
 * exposure, as a list, most first, each with what it's on, its verdict and
 * risk, and, at the right, its share of the most the capability it's on
 * could be exposed to. Those that drive exposure, a capability's riskiest,
 * are tagged. `here` is the page's own doc, which needn't be named; `own`
 * says it's one capability's, so where the share is from isn't named.
 */
export function ExposureTab({
  state,
  readiness,
  exposure,
  here,
  own = false,
}: {
  state: DocqetState;
  readiness: Readiness;
  exposure: Exposure;
  here?: Doc;
  own?: boolean;
}) {
  const rows = exposureRows(state, readiness, exposure);
  const level = own && exposure.exposedTo[0]?.capability.stability;
  return (
    <Section
      title={<Term id="exposure">Exposure</Term>}
      note={
        own
          ? `Each gap and rated decision on it, its own and those of what it's built on, most exposure first: its share of the most ${level ? `a ${STABILITY[level].name}` : "it"} could be exposed to. Only the riskiest counts, so closing the others won't lower it until that one is closed, and where two tie, closing either alone won't either.`
          : "Each gap and rated decision on its capabilities, most exposure first: its share of the most the capability it weighs most on could be exposed to. Each capability counts only its riskiest, which drives exposure, weighed by its level, GA most."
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
        orders={[{ id: "exposure", name: "Most exposure first", sort: byExposure }]}
        item={(r) => ({
          lead: <LeftMark kind={r.kind} size={16} />,
          title: <InlineMarkdown text={r.name} />,
          tags: r.drives ? (
            <Box component="span" sx={drivesTagSx}>
              Drives exposure
            </Box>
          ) : undefined,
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
              <Tooltip title={VERDICT_NAMES[r.verdict].means}>
                <Box component="span" sx={{ color: VERDICT_COLORS[r.verdict] }}>
                  {VERDICT_NAMES[r.verdict].name.toLowerCase()}, risk {r.score}
                </Box>
              </Tooltip>
              {own ? null : (
                <>
                  {" · most on "}
                  <a href={docHref("capability", r.capability.id)}>{r.capability.name}</a>
                </>
              )}
            </>
          ),
          figure: (
            <Box component="span" sx={{ display: "inline-grid", gridTemplateColumns: "120px 40px", alignItems: "center", columnGap: 1.5 }}>
              <ShareBar percent={r.percent} />
              <Box component="span" sx={{ fontVariantNumeric: "tabular-nums", fontWeight: r.drives ? 700 : 500, textAlign: "right" }}>
                {exposureText(r.percent)}
              </Box>
            </Box>
          ),
        })}
        leadWidth={24}
        figureWidth={172}
        empty={readiness.percent === null ? "Nothing in it is started, so nothing is exposed." : "Nothing open on it counts: no gaps, and no rated decisions."}
      />
    </Section>
  );
}

/* A share of the most, filled in the color of the exposure band it falls in. */
export function ShareBar({ percent }: { percent: number }) {
  const band = [...RISK_BANDS].reverse().find((b) => percent >= b.from) ?? RISK_BANDS[0];
  return (
    <Box component="span" aria-hidden sx={{ position: "relative", height: 6, borderRadius: 3, bgcolor: "divider", overflow: "hidden" }}>
      <Box component="span" sx={{ position: "absolute", inset: 0, width: `${Math.min(100, percent)}%`, bgcolor: RISK_BAND_COLORS[band.id], borderRadius: 3 }} />
    </Box>
  );
}

export const drivesTagSx: SystemStyleObject<Theme> = {
  flex: "none",
  px: 0.75,
  py: "1px",
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: "0.02em",
  textTransform: "uppercase",
  color: "warning.main",
  border: 1,
  borderColor: (t) => `color-mix(in srgb, ${t.vars.palette.warning.main} 40%, transparent)`,
  borderRadius: "4px",
};
