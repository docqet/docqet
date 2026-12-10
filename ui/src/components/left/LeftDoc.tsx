import { Fragment, type ReactNode } from "react";
import Box from "@mui/material/Box";
import CodeRoundedIcon from "@mui/icons-material/CodeRounded";
import { LeftMark, gapKind, type LeftKind } from "./LeftMark";
import { InlineMarkdown, plainText } from "../markdown/Markdown";
import { plural } from "../names";
import { RiskBars, VERDICT_NAMES } from "../risk/RiskScore";
import { RiskWorkings } from "../popovers/RiskWorkings";
import { KindIcon } from "../indexParts";
import { StabilityMark } from "../stability/StabilityMark";
import { STABILITY } from "../stability/stability";
import { StandingMark } from "../standing/StandingMark";
import { VERDICT_COLOR, profileBoxSx, type Unmet } from "../risk/RiskProfile";
import { capabilitiesOn } from "../structure";
import type { TermId } from "../term/terms";
import { EvidenceList } from "../doc/EvidenceList";
import { RelatedGroup, personasOfCapabilities, relatedCapabilities, relatedConstraints, relatedPersonas, relatedRules, type RelatedItem } from "../doc/Related";
import { KIND_NAMES, tabHref } from "../doc/DocPage";
import { KindMark, KindNote, PageHeader, Section, Stat } from "../shell/layout";
import { docHref, type DocKind } from "../../routes";
import {
  docOf,
  onOf,
  outcomeDocId,
  riskScore,
  ruleOrConstraintRef,
  technicalDoc,
  type Affected,
  type Capability,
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
 * The top of the page, as a doc's: its trail, its name with its kind's mark
 * before it, saying what the kind means on hover, "Gap", and which,
 * "Product gap", as the note beside it, and its figures. What it says in full is on its About tab, so it isn't
 * repeated here.
 */
export function LeftHeader({
  trail,
  kind,
  term,
  name,
  note,
  title,
  lede,
  stats,
}: {
  trail: ReactNode;
  kind: LeftKind;
  term: TermId;
  name: string;
  note?: ReactNode;
  title: ReactNode;
  /* What it is in a sentence or two, as written, its Markdown rendered. */
  lede?: string | null;
  stats?: ReactNode;
}) {
  return (
    <PageHeader
      trail={trail}
      icon={
        <KindMark term={term} label={name}>
          <LeftMark kind={kind} size={24} decorative />
        </KindMark>
      }
      title={title}
      marks={note ? <KindNote>{note}</KindNote> : undefined}
      lede={lede?.trim() ? <InlineMarkdown text={lede} /> : undefined}
      stats={stats}
    />
  );
}

/* The tabs the three share after About: how its risk is worked out, and where the code marks it. */
export const RISK_TAB = { id: "risk", label: "Risk" } as const;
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
 * The step in some capabilities' readiness that closes a gap or answers a
 * decision, on its own, with the capability it raises most: the readiness
 * closing or answering it would add. None when nothing it's on is started,
 * or when it raises nothing, as an unrated decision that leaves no outcome
 * unmet doesn't.
 */
export function stepFor(capabilities: Capability[], match: (s: Step) => boolean): { step: Step; capability: Capability } | null {
  let best: { step: Step; capability: Capability } | null = null;
  for (const capability of capabilities)
    for (const s of capability.readiness.steps)
      for (const step of [s, ...s.steps]) if (match(step) && (!best || step.gain > best.step.gain)) best = { step, capability };
  return best;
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
  const items = affected.flatMap((a): RelatedItem[] => {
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
  return <RelatedGroup label={label} term="outcome" items={items} />;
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
