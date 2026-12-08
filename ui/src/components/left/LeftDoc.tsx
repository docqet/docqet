import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import CodeRoundedIcon from "@mui/icons-material/CodeRounded";
import { LeftMark, gapKind, type LeftKind } from "./LeftMark";
import { InlineMarkdown, plainText } from "../markdown/Markdown";
import { CapabilityStability } from "../CapabilityLabel";
import { NAMES } from "../names";
import { RiskBars, VERDICT_NAMES } from "../risk/RiskScore";
import { RiskWorkings } from "../popovers/RiskWorkings";
import { ClaimsValue } from "../popovers/ClaimDetails";
import { KindIcon } from "../indexParts";
import Tooltip from "@mui/material/Tooltip";
import LinkOffRoundedIcon from "@mui/icons-material/LinkOffRounded";
import { StabilityMark } from "../stability/StabilityMark";
import { STABILITY } from "../stability/stability";
import { VERDICT_COLOR, profileBoxSx, type Claim } from "../risk/RiskProfile";
import { capabilitiesOn } from "../structure";
import type { TermId } from "../term/terms";
import { EvidenceList } from "../doc/EvidenceList";
import { RelatedGroup, personasOfCapabilities, relatedCapabilities, relatedPersonas, type RelatedItem } from "../doc/Related";
import { KIND_NAMES, tabHref } from "../doc/DocPage";
import { decisionHref, tradeoffHref } from "../Fields";
import { KindMark, KindNote, PageHeader, Section, Stat } from "../shell/layout";
import { docHref, type DocKind } from "../../routes";
import {
  docOf,
  onOf,
  outcomeDocId,
  riskScore,
  technicalDoc,
  verdictOf,
  type Affected,
  type Capability,
  type Constraint,
  type Decision,
  type DocqetState,
  type EvidencePlace,
  type Gap,
  type Persona,
  type Risk,
  type Step,
  type Tradeoff,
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
 * sits on the 0 to 100 scale; or, when nothing it's on is started, why it
 * scores 0. It links to the tab that works it out.
 */
export function RiskFigure({ risk }: { risk: Risk }) {
  const unstarted = risk.on.every((o) => o.weight === 0);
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
          ? "Nothing it's on is started, so it scores 0 of 100"
          : `${VERDICT_NAMES[risk.verdict].means.replace(/\.$/, "")}: ${VERDICT_RANGE[risk.verdict]}`
      }
      href={tabHref(RISK_TAB.id)}
    />
  );
}

/*
 * How a gap's or rated decision's risk is worked out, on the capability it
 * scores highest on: each part as its tag, opening what it means, with where
 * it sits in its range and what it contributes, a broken claim opening
 * which. Its score on each capability is in the rail, so it isn't repeated
 * here.
 */
export function RiskWhy({ risk, claims }: { risk: Risk; claims: Claim[] }) {
  const top = risk.on[0];
  return (
    <Section
      title="How its risk is worked out"
      term="risk"
      note={
        top && risk.on.length > 1
          ? `Worked out on ${top.capability.name}, where it scores highest. Its score on each is beside this, under Related.`
          : undefined
      }
    >
      <Box sx={profileBoxSx}>
        {top ? (
          <RiskWorkings risk={risk} on={top} interactive claim={<ClaimsValue on={top} claims={claims} />} />
        ) : (
          <Box component="p" sx={{ color: "text.disabled" }}>
            It isn&rsquo;t on any capability showing.
          </Box>
        )}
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
 * or when it doesn't count, as an unrated decision doesn't.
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
 * The expected outcomes it affects, in the rail, as any doc is there: each
 * by what it expects, cut to a line, with its quality and level on hover,
 * peeking at it when clicked. After it, the level that expects it, and,
 * where it's one of `claims`, a broken link in the warning color, saying
 * on which capabilities it breaks that claim. With none, the group isn't
 * shown.
 */
export function OutcomeGroup({ label, affected, claims = [] }: { label: string; affected: Affected[]; claims?: Claim[] }) {
  const items = affected.flatMap((a): RelatedItem[] => {
    if (a.kind !== "outcome") return [];
    const { outcome, quality } = a;
    const broken = claims.filter((c) => c.outcome?.outcome.id === outcome.id).flatMap((c) => c.by);
    return [
      {
        key: outcome.id,
        href: docHref("outcome", outcomeDocId(outcome.id)),
        icon: <KindIcon kind="outcome" />,
        name: outcome.text,
        note: `${quality.name} · ${STABILITY[outcome.level].name}${broken.length ? ` · breaks a claim on ${broken.map((c) => c.name).join(", ")}` : ""}`,
        after: (
          <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
            {broken.length ? (
              <Tooltip title={`Breaks a claim on ${broken.map((c) => c.name).join(", ")}`}>
                <LinkOffRoundedIcon aria-label="Breaks a claim" sx={{ fontSize: "15px !important", color: "warning.main" }} />
              </Tooltip>
            ) : null}
            <StabilityMark level={outcome.level} statement={false} focusable={false} size="short" />
          </Box>
        ),
      },
    ];
  });
  return <RelatedGroup label={label} term="outcome" items={items} />;
}

/* ——— Each kind as the rail lists it ——— */

export const relatedGaps = (gaps: Gap[]): RelatedItem[] =>
  gaps.map((g) => ({ key: g.id, href: docHref("gap", g.id), icon: <LeftMark kind={gapKind(g)} size={15} decorative />, name: plainText(g.name) }));

export const relatedTradeoffs = (tradeoffs: Tradeoff[]): RelatedItem[] =>
  tradeoffs.map((t) => ({ key: t.id, href: tradeoffHref(t), icon: <LeftMark kind="tradeoff" size={15} decorative />, name: plainText(t.name) }));

export const relatedDecisions = (decisions: Decision[]): RelatedItem[] =>
  decisions.map((d) => ({ key: d.id, href: decisionHref(d), icon: <LeftMark kind="decision" size={15} decorative />, name: plainText(d.name) }));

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
 * The capabilities a risk is scored on, highest first, each with its level
 * and its score there, in its verdict's color, only when it's on several:
 * on one, its score is the risk figure. A capability it's on is under "On",
 * so it's left out.
 */
export const scoredOn = (risk: Risk, on: string[]): RelatedItem[] =>
  risk.on.length < 2
    ? []
    : risk.on
        .filter((o) => !on.includes(`capability:${o.capability.id}`))
        .map((o) => ({
          key: o.capability.id,
          href: docHref("capability", o.capability.id),
          icon: NAMES.capability.icon,
          name: o.capability.name,
          after: (
            <>
              <CapabilityStability level={o.capability.stability} name={o.capability.name} focusable={false} />
              <Box
                component="span"
                sx={{ minWidth: "2em", textAlign: "right", fontWeight: 600, fontVariantNumeric: "tabular-nums", color: VERDICT_COLOR[verdictOf(o.score)] }}
              >
                {riskScore(o.score)}
              </Box>
            </>
          ),
        }));

/* What it says, short enough for the tab's title. */
export const plainTitle = (summary: string) => (summary.length > 60 ? `${summary.slice(0, 60).trimEnd()}…` : summary);
