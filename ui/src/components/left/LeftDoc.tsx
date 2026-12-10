// docqet:implements capability:find-the-next-step
import { Fragment, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import CodeRoundedIcon from "@mui/icons-material/CodeRounded";
import { LeftMark, gapKind, type LeftKind } from "./LeftMark";
import { InlineMarkdown, plainText } from "../markdown/Markdown";
import { plural } from "../names";
import { RiskBars, VERDICT_NAMES } from "../risk/RiskScore";
import { RiskWorkings } from "../popovers/RiskWorkings";
import { KindIcon } from "../indexParts";
import { StabilityMark } from "../stability/StabilityMark";
import { STABILITY, STABILITY_LEVEL_IDS } from "../stability/stability";
import { StandingMark } from "../standing/StandingMark";
import { VERDICT_COLOR, profileBoxSx, type Unmet } from "../risk/RiskProfile";
import { capabilitiesOn } from "../structure";
import type { TermId } from "../term/terms";
import { EvidenceList } from "../doc/EvidenceList";
import {
  RelatedGroup,
  RelatedRows,
  personasOfCapabilities,
  relatedCapabilities,
  relatedConstraints,
  relatedPersonas,
  relatedRules,
  type RelatedItem,
} from "../doc/Related";
import { KIND_NAMES, lineSx, tabHref } from "../doc/DocPage";
import { KindMark, KindNote, PageHeader, Section, Stat } from "../shell/layout";
import { decisionHref } from "../Fields";
import { ProjectIcon } from "../shell/ProductPicker";
import { gainText } from "../steps/Steps";
import { docHref, type DocKind } from "../../routes";
import {
  appliesAt,
  docOf,
  onOf,
  verdictOf,
  outcomeDocId,
  riskScore,
  ruleOrConstraintRef,
  technicalDoc,
  type Affected,
  type Capability,
  type CapabilityLevel,
  type Decision,
  type Doc,
  type Level,
  type Readiness,
  type Constraint,
  type DocqetState,
  type EvidencePlace,
  type Gap,
  type Persona,
  type Risk,
  type Step,
  type Verdict,
} from "../../state";

/*
 * What the pages of a gap, an open decision and a tradeoff share, so the
 * three read alike and as every doc page does: a trail to its list,
 * and to the docs opened on the way here, its kind and name, its figures, then its tabs, About first, and beside
 * them, always in sight, what it's related to, the docs it's on first.
 * They have a header of their own, laid out as a doc's.
 */

/*
 * The top of the page, as a doc's: its name with its kind's mark before
 * it, saying what the kind means on hover, "Gap", and which, "Product gap",
 * as the note beside it, and what it is in a sentence or two, at reading
 * size. Its trail and figures are laid out by DocBody.
 */
export function LeftHeader({
  kind,
  term,
  name,
  note,
  title,
  lede,
}: {
  kind: LeftKind;
  term: TermId;
  name: string;
  note?: ReactNode;
  title: ReactNode;
  /* What it is in a sentence or two, as written, its Markdown rendered. */
  lede?: string | null;
}) {
  return (
    <PageHeader
      focal
      icon={
        <KindMark term={term} label={name}>
          <LeftMark kind={kind} size={24} decorative />
        </KindMark>
      }
      title={title}
      marks={note ? <KindNote>{note}</KindNote> : undefined}
      lede={lede?.trim() ? <InlineMarkdown text={lede} /> : undefined}
    />
  );
}

/* The tabs the three share after About: how its risk is worked out, and where the code marks it. */
export const RISK_TAB = { id: "risk", label: "Risk" } as const;
/* A gap's or open decision's tab saying what it holds back and what closing or answering it adds to each readiness it's in. */
export const READINESS_TAB = { id: "readiness", label: "Readiness", term: "readiness" } as const;
export const EVIDENCE_TAB = { id: "evidence", label: "Evidence" } as const;

/* Where each verdict sits on the scale, so a score reads against it. */
const VERDICT_RANGE: Record<Verdict, string> = {
  acceptable: "under 33 of 100",
  tolerable: "33 to 66 of 100",
  unacceptable: "67 or more of 100",
};

/*
 * A gap's or rated decision's risk, as a figure: its score and verdict, in
 * the verdict's color, and in its note what the verdict means and where it
 * sits on the 0 to 100 scale; or, when nothing it's on is started, that it
 * counts toward no exposure yet. It links to the tab that works it out.
 */
export function RiskFigure({ risk }: { risk: Risk }) {
  const unstarted = risk.started === 0;
  return (
    <Stat
      label="Risk"
      term="risk"
      value={
        <Box
          component="span"
          sx={{ display: "inline-flex", alignItems: "center", gap: 1, fontVariantNumeric: "tabular-nums", color: VERDICT_COLOR[risk.verdict] }}
        >
          <RiskBars verdict={risk.verdict} size="small" />
          {riskScore(risk.score)}
          <Box component="span" sx={{ fontSize: 15, fontWeight: 650 }}>
            {VERDICT_NAMES[risk.verdict].name}
          </Box>
        </Box>
      }
      note={
        unstarted
          ? "Nothing it's on is started, so it counts toward no exposure yet"
          : `${VERDICT_NAMES[risk.verdict].means.replace(/\.$/, "")}: ${VERDICT_RANGE[risk.verdict]}`
      }
      href={tabHref(RISK_TAB.id)}
    />
  );
}

/*
 * How a gap's or rated decision's risk is worked out, from its ratings
 * alone: each part as its tag, opening what it means, with where it sits in
 * its range and what it contributes. It's the same on every capability it's
 * on, so the note says how many it counts on, and how many of those are
 * started, the only ones it counts toward exposure on.
 */
export function RiskWhy({ risk }: { risk: Risk }) {
  const n = risk.on.length;
  /* Of those showing, so the two always agree, whatever the scope leaves out. */
  const started = risk.on.filter((c) => c.stability !== null).length;
  return (
    <Section
      title="How its risk is worked out"
      term="risk"
      note={
        n
          ? `The same on every capability it's on. It counts on ${plural(n, "capability", "capabilities")}, ${started === n ? (n === 1 ? "started" : "all started") : `${started} started`}.`
          : "It isn't on any capability showing."
      }
    >
      <Box sx={profileBoxSx}>
        <RiskWorkings risk={risk} interactive />
      </Box>
    </Section>
  );
}

/* Where the code marks it, or that nothing does yet. How many is on its tab. */
export function InTheCode({ state, places }: { state: DocqetState; places: EvidencePlace[] }) {
  return (
    <Section title="Evidence" term="evidence" note="Where the code marks it.">
      {places.length ? (
        <EvidenceList state={state} places={places} icon={<CodeRoundedIcon sx={{ fontSize: 15 }} />} open={false} />
      ) : (
        <Box component="p" sx={{ fontSize: 13.5, color: "text.disabled" }}>
          Not marked yet
        </Box>
      )}
    </Section>
  );
}

/*
 * The riskiest open gap or decision something has, as a figure, drawn as a
 * risk is: its bars, score and verdict, in the verdict's color, then what
 * it is, by name, with its kind's mark. It links to its page.
 */
export function RiskItemFigure({
  label = "Biggest risk",
  score,
  item,
  note,
}: {
  label?: string;
  score: number;
  item: { gap: Gap | null; decision: Decision | null };
  note?: ReactNode;
}) {
  const verdict = verdictOf(score);
  const { gap, decision } = item;
  return (
    <Stat
      label={label}
      term="risk"
      value={
        <Box component="span" sx={{ display: "flex", flexDirection: "column", gap: 0.5, minWidth: 0 }}>
          <Box
            component="span"
            sx={{ display: "inline-flex", alignItems: "center", gap: 1, fontVariantNumeric: "tabular-nums", color: VERDICT_COLOR[verdict] }}
          >
            <RiskBars verdict={verdict} size="small" />
            {riskScore(score)}
            <Box component="span" sx={{ fontSize: 15, fontWeight: 650 }}>
              {VERDICT_NAMES[verdict].name}
            </Box>
          </Box>
          <Box
            component="span"
            sx={{ display: "flex", alignItems: "flex-start", gap: 0.75, fontSize: 14, fontWeight: 600, lineHeight: 1.35, letterSpacing: 0 }}
          >
            <Box component="span" sx={{ display: "inline-flex", flex: "none", mt: "2px" }}>
              <LeftMark kind={gap ? gapKind(gap) : "decision"} size={15} decorative />
            </Box>
            <Box component="span" sx={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
              {plainText(gap ? gap.name : decision!.name)}
            </Box>
          </Box>
        </Box>
      }
      note={note}
      href={gap ? docHref("gap", gap.id) : decisionHref(decision!)}
    />
  );
}

/* A level a gap or decision holds back on a capability: one it's at already, so that level expects it now, `owed`, or one it blocks it from reaching. */
export type Held = { capability: Capability; level: Level; owed: boolean };

/* A level's place, a draft before them all. */
const rank = (level: CapabilityLevel) => (level ? STABILITY_LEVEL_IDS.indexOf(level) : -1);

/*
 * What a gap or decision holds back, the levels that wait on it, most
 * pressing first: those a capability it's on is already at, so that level
 * expects it now, `owed`, as the server works out for a gap, then those an
 * expected outcome it names blocks a capability from reaching, lowest
 * first. With them, how many expected outcomes it leaves unmet, through
 * what it affects or the rules it says don't hold.
 */
export function heldBack(
  capabilities: Capability[],
  affected: Affected[],
  owed: { capability: Capability; outcome: string }[],
): { held: Held[]; outcomes: number } {
  const outcomes = affected.flatMap((a) => (a.kind === "outcome" ? [a.outcome] : []));
  const blocks = capabilities.flatMap((capability) =>
    outcomes.flatMap((outcome): Held[] =>
      !appliesAt(outcome, capability.stability) && rank(outcome.level) > rank(capability.stability) ? [{ capability, level: outcome.level, owed: false }] : [],
    ),
  );
  const held = [...owed.map((o) => ({ capability: o.capability, level: o.capability.stability!, owed: true })), ...blocks].sort(
    (a, b) => Number(b.owed) - Number(a.owed) || rank(a.level) - rank(b.level),
  );
  return { held, outcomes: new Set([...outcomes.map((o) => o.id), ...owed.map((o) => o.outcome)]).size };
}

/*
 * What a gap or decision holds back, as a figure: the most pressing level
 * that waits on it, "Beta expects it of Charge city tax", lit as a warning,
 * since that capability claims a level it doesn't meet yet, or "Blocks
 * Beta for Charge city tax", with how many more; under it, how many
 * expected outcomes it leaves unmet. The same whoever looks at it, so it
 * doesn't depend on whose readiness is in view. It links to the tab that
 * says more.
 */
export function HoldsBackFigure({ held, outcomes }: { held: Held[]; outcomes: number }) {
  const first = held[0];
  const more = first ? new Set(held.filter((h) => h.owed === first.owed && h.level === first.level).map((h) => h.capability.id)).size - 1 : 0;
  return (
    <Stat
      label="Holds back"
      term="stability"
      value={
        first ? (
          <span className="stat-name">
            {first.owed
              ? `${STABILITY[first.level].name} expects it of ${first.capability.name}`
              : `Blocks ${STABILITY[first.level].name} for ${first.capability.name}`}
            {more > 0 ? ` and ${more} more` : ""}
          </span>
        ) : (
          "No level"
        )
      }
      note={outcomes ? `It leaves ${plural(outcomes, "expected outcome", "expected outcomes")} unmet` : "It leaves no expected outcome unmet"}
      tone={first?.owed ? "warn" : undefined}
      href={tabHref(READINESS_TAB.id)}
    />
  );
}

/* What a gap's or decision's step adds to a readiness, wherever it sits in it, on its own or rolled up with others; none when it isn't a step there. */
export function gainIn(readiness: Readiness, match: (s: Step) => boolean): number {
  let best = 0;
  for (const s of [...readiness.steps, ...readiness.parts.flatMap((p) => p.steps)])
    for (const step of [s, ...s.steps]) if (match(step) && step.gain > best) best = step.gain;
  return best;
}

/* One readiness a gap or decision would raise, with what it would add. */
type Lift = { key: string; kind: string; icon: ReactNode; name: string; href: string | null; now: number; gain: number };

/* The kinds whose readiness it can raise, in the order the tab lists them. */
const LIFT_KINDS = ["capability", "feature", "area", "initiative", "persona", "problem"] as const;

/*
 * Every readiness closing a gap or answering a decision would raise, and by
 * how much: each capability it's on, everything those are part of or used
 * by, and the whole product. The most it adds is on a capability; what
 * that's part of counts more capabilities, so it adds less there.
 */
function liftsOf(state: DocqetState, match: (s: Step) => boolean): Lift[] {
  const lifts: Lift[] = [];
  for (const kind of LIFT_KINDS) {
    const docs: (Doc & { readiness: Readiness })[] =
      kind === "capability"
        ? state.capabilities
        : kind === "feature"
          ? state.features
          : kind === "area"
            ? state.areas
            : kind === "initiative"
              ? state.initiatives
              : kind === "persona"
                ? state.personas
                : state.problems;
    const here = docs
      .map((d) => ({ d, gain: gainIn(d.readiness, match) }))
      .filter((x) => x.gain > 0 && x.d.readiness.percent !== null)
      .sort((a, b) => b.gain - a.gain);
    for (const { d, gain } of here)
      lifts.push({
        key: `${kind}:${d.id}`,
        kind: KIND_NAMES[kind].one,
        icon: <KindIcon kind={kind} />,
        name: d.name,
        href: docHref(kind, d.id),
        now: d.readiness.percent!,
        gain,
      });
  }
  const product = state.status.readiness;
  const gain = gainIn(product, match);
  if (gain > 0 && product.percent !== null)
    lifts.push({ key: "product", kind: "Product", icon: <ProjectIcon size={15} />, name: "The whole product", href: null, now: product.percent, gain });
  return lifts;
}

/*
 * A gap's or open decision's Readiness tab: what Holds back is made of, the
 * expected outcomes it leaves unmet, each with the level that expects it;
 * then what closing or answering it would add to each readiness it's in,
 * now and with it done, since that depends on whose readiness you look at.
 */
export function ReadinessTab({
  state,
  match,
  affected,
  unmet,
  mark,
  verb,
  started,
}: {
  state: DocqetState;
  match: (s: Step) => boolean;
  affected: Affected[];
  unmet: Unmet[];
  mark: "gap" | "open";
  verb: "Closing" | "Answering";
  /* Whether anything it's on is started, so it can raise a readiness at all. */
  started: boolean;
}) {
  const outcomes = outcomeItems(affected, unmet, mark);
  const lifts = liftsOf(state, match);
  return (
    <>
      <Section
        title="What it leaves unmet"
        term="outcome"
        note="The expected outcomes it leaves unmet, and the rules or constraints it says don't hold, each with the level that expects it."
      >
        {outcomes.length ? (
          <Box sx={{ display: "flex", flexDirection: "column", gap: "2px", maxWidth: 560 }}>
            <RelatedRows shown={outcomes} />
          </Box>
        ) : (
          <Box component="p" sx={lineSx}>
            It leaves no expected outcome unmet.
          </Box>
        )}
      </Section>
      <Section
        title={`What ${verb.toLowerCase()} it adds`}
        term="readiness"
        note="It depends whose readiness you look at: a capability it's on gains most, and what that capability is part of gains less, since it counts more capabilities."
      >
        {lifts.length ? (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Readiness of</TableCell>
                  <TableCell sx={{ width: 120 }}>Kind</TableCell>
                  <TableCell sx={{ width: 90, textAlign: "right" }}>Now</TableCell>
                  <TableCell sx={{ width: 110, textAlign: "right" }}>With it done</TableCell>
                  <TableCell sx={{ width: 80, textAlign: "right" }}>Adds</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {lifts.map((l) => (
                  <TableRow key={l.key}>
                    <TableCell>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
                        <Box component="span" sx={{ display: "inline-flex", flex: "none" }}>
                          {l.icon}
                        </Box>
                        {l.href ? (
                          <a href={l.href}>{l.name}</a>
                        ) : (
                          <Box component="span" sx={{ fontWeight: 600 }}>
                            {l.name}
                          </Box>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ color: "text.secondary" }}>{l.kind}</TableCell>
                    <TableCell sx={{ textAlign: "right", fontVariantNumeric: "tabular-nums", color: "text.secondary" }}>{Math.round(l.now)}%</TableCell>
                    <TableCell sx={{ textAlign: "right", fontVariantNumeric: "tabular-nums", color: "text.secondary" }}>
                      {Math.round(Math.min(l.now + l.gain, 100))}%
                    </TableCell>
                    <TableCell sx={{ textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 700, color: "ready.high" }}>
                      {gainText(l.gain)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        ) : (
          <Box component="p" sx={lineSx}>
            {started ? `${verb} it adds no readiness.` : `Nothing it's on is started, so ${verb.toLowerCase()} it adds no readiness yet.`}
          </Box>
        )}
      </Section>
    </>
  );
}

/*
 * The constraints something on capabilities, features or areas bears on:
 * those their capabilities follow, or keep to through the rules they follow
 * and what they're built on. On a mechanism or component, those it respects
 * itself.
 */
export function constraintsOn(state: DocqetState, on: string[]): Constraint[] {
  const respected = new Set(
    onOf({ on }).flatMap(({ type, id }) => (type === "mechanism" || type === "component" ? (technicalDoc(state, `${type}:${id}`)?.respects ?? []) : [])),
  );
  const capabilities = new Set(
    capabilitiesOn(
      state,
      on.filter((ref) => !/^(mechanism|component):/.test(ref)),
    ).map((c) => c.id),
  );
  return state.constraints.filter((c) => respected.has(c.id) || c.capabilities.some((id) => capabilities.has(id)));
}

/*
 * The personas who have the problems the capabilities, features or areas
 * it's on solve. What's built on a mechanism or component isn't any one
 * persona's, so those add none.
 */
export const personasOn = (state: DocqetState, on: string[]): Persona[] =>
  personasOfCapabilities(
    state,
    capabilitiesOn(
      state,
      on.filter((ref) => !/^(mechanism|component):/.test(ref)),
    ),
  );

/*
 * What it affects, in the rail, as any doc is there: what's written first,
 * then what follows from it. A rule or constraint it says doesn't hold, by
 * its name, with, under it, the expected outcome that follows from it, on
 * the capabilities whose levels expect it, each of which earns that much
 * less maturity: "so Holds to its rules is unmet on Charge city tax". Only
 * a gap can affect a rule or constraint. An expected outcome it names, by
 * its name, cut to a line, with its quality and level on hover, peeking at
 * it when clicked. After it, the level that expects it, and, where it's one
 * of `unmet`, its standing's mark, a gap's or an open decision's, as `mark`
 * says, saying on which capabilities it leaves it unmet. With none, the
 * group isn't shown.
 */
export function OutcomeGroup({ label, affected, unmet = [], mark = "gap" }: { label: string; affected: Affected[]; unmet?: Unmet[]; mark?: "gap" | "open" }) {
  return <RelatedGroup label={label} term="outcome" items={outcomeItems(affected, unmet, mark)} />;
}

/* What it affects as rows, as OutcomeGroup lists them, for the rail or a tab. */
function outcomeItems(affected: Affected[], unmet: Unmet[], mark: "gap" | "open"): RelatedItem[] {
  return affected.flatMap((a): RelatedItem[] => {
    if (a.kind !== "outcome") {
      const ref = ruleOrConstraintRef(a);
      const item = a.kind === "rule" ? relatedRules([a.rule])[0] : relatedConstraints([a.constraint])[0];
      const follows = unmet.filter((u) => u.through && ruleOrConstraintRef(u.through) === ref);
      return [{ ...item, key: ref, under: follows.map((u) => <FollowsLine key={u.outcome.id} unmet={u} />) }];
    }
    const { outcome, quality } = a;
    const on = unmet.filter((u) => !u.through && u.outcome.id === outcome.id).flatMap((u) => u.by);
    const names = on.map((c) => c.name).join(", ");
    return [
      {
        key: outcome.id,
        href: docHref("outcome", outcomeDocId(outcome.id)),
        icon: <KindIcon kind="outcome" />,
        name: outcome.name,
        note: `${quality.name} · ${STABILITY[outcome.level].name}${on.length ? ` · unmet on ${names}` : ""}`,
        after: (
          <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
            {on.length ? <StandingMark standing={mark} label={`Unmet on ${names}`} /> : null}
            <StabilityMark level={outcome.level} statement={false} focusable={false} size="short" />
          </Box>
        ),
      },
    ];
  });
}

/* What follows from a rule or constraint a gap says doesn't hold, under it in the rail: the outcome it leaves unmet, and on which capabilities, each a link. */
function FollowsLine({ unmet }: { unmet: Unmet }) {
  return (
    <Box component="p" sx={followsSx}>
      <Box component="span" aria-hidden sx={{ justifySelf: "center", color: "text.disabled" }}>
        └
      </Box>
      <span>
        so <a href={docHref("outcome", outcomeDocId(unmet.outcome.id))}>{unmet.outcome.name}</a> is unmet on{" "}
        {unmet.by.map((c, i) => (
          <Fragment key={c.id}>
            {i ? ", " : null}
            <a href={docHref("capability", c.id)}>{c.name}</a>
          </Fragment>
        ))}
      </span>
    </Box>
  );
}

/* A line under a row of the rail, its text lined up with the row's name, the links in it in the text's color until hovered. */
const followsSx = {
  display: "grid",
  gridTemplateColumns: "15px minmax(0, 1fr)",
  columnGap: 1,
  mt: "-3px",
  mb: "3px",
  fontSize: 12.5,
  lineHeight: 1.45,
  color: "text.secondary",
  "& a": { color: "text.primary", textDecoration: "none", "&:hover": { color: "primary.main", textDecoration: "underline" } },
} as const;

/* ——— Each kind as the rail lists it ——— */

export const relatedGaps = (gaps: Gap[]): RelatedItem[] =>
  gaps.map((g) => ({ key: g.id, href: docHref("gap", g.id), icon: <LeftMark kind={gapKind(g)} size={15} decorative />, name: plainText(g.name) }));

/* The docs it's on, each with its icon, and a capability with its level. Any not showing are left out. */
export const relatedOn = (state: DocqetState, on: string[]): RelatedItem[] =>
  onOf({ on }).flatMap(({ type, id }): RelatedItem[] => {
    const doc = docOf(state, type, id);
    if (!doc) return [];
    if (type === "capability") return relatedCapabilities([doc as Capability]);
    if (type === "persona") return relatedPersonas([doc as Persona]);
    return [{ key: `${type}:${id}`, href: docHref(type as DocKind, id), icon: KIND_NAMES[type as keyof typeof KIND_NAMES]?.icon, name: doc.name }];
  });

/*
 * The capabilities a risk counts on, each with its level, only when it's on
 * several through the docs it's on: its risk is the same on each, and only
 * the started ones count toward exposure. A capability it's on is under
 * "On", so it's left out.
 */
export const countsOn = (risk: Risk, on: string[]): RelatedItem[] =>
  risk.on.length < 2 ? [] : relatedCapabilities(risk.on.filter((c) => !on.includes(`capability:${c.id}`)));

/* What it says, short enough for the tab's title. */
export const plainTitle = (summary: string) => (summary.length > 60 ? `${summary.slice(0, 60).trimEnd()}…` : summary);
