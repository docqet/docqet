// docqet:implements capability:view-readiness capability:work-out-maturity capability:roll-up-exposure
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import { InlineMarkdown, plainText } from "../markdown/Markdown";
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
  exposureScore,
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
  type RiskOn,
  type UnstableDependency,
  type Verdict,
} from "../../state";
import { plural } from "../names";
import { tabHref } from "./DocPage";
import { DetailsPopover } from "../popovers/DetailsPopover";
import { DependencyRiskDetails } from "../popovers/DependencyRiskDetails";

/*
 * Where something stands, the same on every page that has a readiness: in
 * its header, readiness, saying in words how far along its capabilities
 * are, and beside it the cards its kind needs, such as what drags readiness
 * most and the step that would raise it most. On its Exposure tab, last,
 * each gap, rated decision and unstable dependency behind its exposure, most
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

/* A gap, rated decision or unstable dependency some capabilities are exposed to, with the capability it's on. */
export type ExposureCause = OpenOn & { capability: Capability };

/*
 * What some capabilities' exposure comes from most: the riskiest gap,
 * decision or unstable dependency on the capability that adds most, or null when nothing open on
 * them adds anything, every one scoring 0.
 */
export const exposureCause = (exposure: Exposure): ExposureCause | null => {
  const x = exposure.exposedTo[0];
  return x && x.score > 0 && x.open[0] ? { ...x.open[0], capability: x.capability } : null;
};

/* What a capability is exposed to, in plain text: an unstable dependency as what it depends on. */
export const causeName = (cause: ExposureCause) =>
  cause.gap ? cause.gap.name : cause.decision ? cause.decision.name : `Depends on ${cause.dependency!.capability.name}`;

/* Where what a capability is exposed to is, its page: an unstable dependency's is the capability depended on. */
export const causeHref = (cause: ExposureCause) =>
  cause.gap ? docHref("gap", cause.gap.id) : cause.decision ? decisionHref(cause.decision) : docHref("capability", cause.dependency!.capability.id);

/* What kind of thing a capability is exposed to is, in a word or two. */
const causeKind = (cause: ExposureCause) => (cause.gap ? "Gap" : cause.decision ? "Decision" : "Unstable dependency");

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
  of: string;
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
  if (!exposed)
    return <Stat label={label} term="exposure" value="Nothing open" tone="ok" note="No gaps, rated decisions or unstable dependencies on it" href={href} />;
  if (!cause) return <Stat label={label} term="exposure" value="Nothing at stake" tone="ok" note="Everything open on it scores 0" href={href} />;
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
          {causeKind(cause)}
          {own ? "" : ` on ${cause.capability.name}`} · risk {cause.score} · exposure {exposureScore(exposure.score ?? 0)}
          {exposure.band ? `, ${exposure.band.name}` : ""}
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

/*
 * One gap or rated decision behind an exposure, at its highest risk on the
 * capabilities counted, or one unstable dependency, on the capability that
 * depends.
 */
type ExposureRow = {
  key: string;
  kind: "product-gap" | "technical-gap" | "decision" | "dependency";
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
  /* An unstable dependency's, for how its risk is worked out. */
  dependency?: UnstableDependency;
};

/*
 * Every gap and rated decision on some started capabilities, their own and
 * those of what they're built on, each at its highest risk on the
 * capabilities counted, and every capability they depend on at a lower
 * level, riskiest first. The riskiest on a capability leads its exposure,
 * and the rest fill that one's band.
 */
function exposureRows(state: DocqetState, readiness: Readiness, exposure: Exposure): ExposureRow[] {
  const counted = new Set(exposure.exposedTo.map((x) => x.capability.id));
  const highest = (on: RiskOn[]) => on.filter((o) => counted.has(o.capability.id)).sort((a, b) => b.score - a.score || b.raw - a.raw)[0];
  const row = (key: string, base: Omit<ExposureRow, "key" | "capability" | "score" | "verdict">, on: RiskOn[]): ExposureRow[] => {
    const h = highest(on);
    return h ? [{ ...base, key, capability: h.capability, score: h.score, verdict: verdictOf(h.score) }] : [];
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
  const dependencies = exposure.exposedTo.flatMap((x) =>
    x.open.flatMap(({ dependency: d, score }): ExposureRow[] =>
      d
        ? [
            {
              key: `depends-on:${x.capability.id}:${d.capability.id}`,
              kind: "dependency",
              name: `Depends on ${d.capability.name}`,
              href: docHref("capability", d.capability.id),
              on: [`capability:${x.capability.id}`],
              capability: x.capability,
              score,
              verdict: verdictOf(score),
              text: `${d.capability.name} ${d.capability.id} ${x.capability.name}`,
              dependency: d,
            },
          ]
        : [],
    ),
  );
  return [...gaps, ...decisions, ...dependencies].sort(byExposure);
}

const byExposure = (a: ExposureRow, b: ExposureRow) => b.score - a.score;

const KIND_FILTER: ListFilter<ExposureRow> = {
  id: "kind",
  label: "Kind",
  values: ["gap", "decision", "dependency"],
  name: (v) => (v === "gap" ? "Gaps" : v === "decision" ? "Decisions" : "Unstable dependencies"),
  of: (r) => (r.kind === "decision" || r.kind === "dependency" ? r.kind : "gap"),
};

/*
 * The Exposure tab: each gap, rated decision and unstable dependency behind something's
 * exposure, as a list, riskiest first, each with what it's on and its
 * verdict, and, at the right, its risk, on the same scale as exposure. `here`
 * is the page's own doc, which needn't be named; `own` says it's one
 * capability's, so where its risk is highest isn't named.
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
  return (
    <Section
      title={<Term id="exposure">Exposure</Term>}
      note={
        own
          ? "Each gap and rated decision on it, its own and those of what it's built on, and each capability it depends on at a lower level, riskiest first. The riskiest leads its exposure and sets its band, and the others fill the rest of that band toward the top, never past it, so closing the riskiest lowers it most."
          : "Each gap and rated decision on its capabilities, at its highest risk among them, and each capability they depend on at a lower level, riskiest first. Each capability's exposure is led by the riskiest on it, with the others filling that one's band, and each counts by its level, GA most, as in maturity."
      }
    >
      <Listing
        rows={rows}
        rowKey={(r) => r.key}
        href={(r) => r.href}
        of={{ one: "gap, decision or dependency", many: "gaps, decisions and dependencies" }}
        title={null}
        search={(r) => r.text}
        filters={[KIND_FILTER]}
        orders={[{ id: "exposure", name: "Riskiest first", sort: byExposure }]}
        item={(r) => ({
          lead: <LeftMark kind={r.kind} size={16} />,
          title: <InlineMarkdown text={r.name} />,
          meta: (
            <>
              {r.kind === "decision"
                ? "Decision"
                : r.kind === "dependency"
                  ? "Unstable dependency"
                  : r.kind === "technical-gap"
                    ? "Technical gap"
                    : "Product gap"}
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
                  {VERDICT_NAMES[r.verdict].name.toLowerCase()}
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
              <ShareBar percent={r.score} />
              {r.dependency ? (
                <DetailsPopover hoverOnly title={<DependencyRiskDetails dependency={r.dependency} />}>
                  <Box component="span" sx={{ fontVariantNumeric: "tabular-nums", fontWeight: r.score > 0 ? 700 : 500, textAlign: "right" }}>
                    {r.score}
                  </Box>
                </DetailsPopover>
              ) : (
                <Box component="span" sx={{ fontVariantNumeric: "tabular-nums", fontWeight: r.score > 0 ? 700 : 500, textAlign: "right" }}>
                  {r.score}
                </Box>
              )}
            </Box>
          ),
        })}
        leadWidth={24}
        figureWidth={172}
        empty={
          readiness.percent === null
            ? "Nothing in it is started, so nothing is exposed."
            : "Nothing open on it counts: no gaps, no rated decisions, and nothing it depends on is less stable."
        }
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
