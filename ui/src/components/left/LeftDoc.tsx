import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import CodeRoundedIcon from "@mui/icons-material/CodeRounded";
import { LeftMark, gapKind, type LeftKind } from "./LeftMark";
import { InlineMarkdown, plainText } from "../markdown/Markdown";
import { CapabilityStability } from "../CapabilityLabel";
import { NAMES } from "../names";
import { RiskBars, VERDICT_NAMES } from "../risk/RiskScore";
import { RiskWorkings } from "../popovers/RiskWorkings";
import { VERDICT_COLOR, profileBoxSx, type Claim } from "../risk/RiskProfile";
import { STABILITY } from "../stability/stability";
import { capabilitiesOn } from "../structure";
import { Term } from "../term/Term";
import type { TermId } from "../term/terms";
import { EvidenceList } from "../doc/EvidenceList";
import { RelatedGroup, personasOfCapabilities, relatedCapabilities, relatedPersonas, type RelatedItem } from "../doc/Related";
import { Crumb, KIND_NAMES, tabHref } from "../doc/DocPage";
import { decisionHref, tradeoffHref } from "../Fields";
import { PageHeader, Section, Stat } from "../shell/layout";
import { docHref, sectionHref, sidedTitle, type DocKind, type Section as NavSection, type Side } from "../../routes";
import {
  docOf,
  onOf,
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
 * three read alike and as every doc page does: a trail to its side's list,
 * its kind and name, its figures, then its tabs, About first, and beside
 * them, always in sight, what it's related to, the docs it's on first.
 * They have a header of their own, laid out as a doc's.
 */

/* Where it sits, as a trail: its section, showing its side, such as Technical gaps. What it's on is in the rail, since it can be on several. */
export function LeftTrail({ section, many, side }: { section: NavSection; many: string; side: Side }) {
  return <Crumb href={sectionHref(section, { kind: side })}>{sidedTitle(side, many)}</Crumb>;
}

/*
 * The top of the page, as a doc's: its trail, its kind with its mark, saying
 * what it is first, "Gap", then which, "Product gap", as the note, its name,
 * and its figures. What it says in full is on its About tab, so it isn't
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
      kind={
        <>
          <LeftMark kind={kind} size={18} decorative />
          <Term id={term}>{name}</Term>
          {note ? (
            <Box component="span" sx={{ fontWeight: 500, color: "text.disabled" }}>
              · {note}
            </Box>
          ) : null}
        </>
      }
      title={title}
      lede={lede?.trim() ? <InlineMarkdown text={lede} /> : undefined}
      stats={stats}
    />
  );
}

/* The tabs the three share after About: how its risk is worked out, and where the code marks it. */
export const RISK_TAB = { id: "risk", label: "Risk" } as const;
export const CODE_TAB = { id: "code", label: "In the code" } as const;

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
 * it sits in its range and what it contributes; then which claims it breaks,
 * and why, or why it breaks none. Its score on each capability is in the
 * rail, so it isn't repeated here.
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
      <Box
        sx={{
          ...profileBoxSx,
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "minmax(0, 1.4fr) minmax(0, 1fr)" },
          gap: "16px 28px",
        }}
      >
        {top ? (
          <Box sx={{ minWidth: 0 }}>
            <RiskWorkings risk={risk} on={top} interactive />
          </Box>
        ) : (
          <Box component="p" sx={{ color: "text.disabled" }}>
            It isn&rsquo;t on any capability showing.
          </Box>
        )}
        <Box sx={{ display: "grid", alignContent: "start", gap: 0.5 }}>
          {claims.map((c, i) => (
            <Box component="p" key={i} sx={{ fontSize: 13.5, lineHeight: 1.5, color: c.breaks ? "warning.main" : "text.secondary" }}>
              {c.text}
            </Box>
          ))}
        </Box>
      </Box>
    </Section>
  );
}

/* Where the code marks it, or that nothing does yet. How many is on its tab. */
export function InTheCode({ state, places }: { state: DocqetState; places: EvidencePlace[] }) {
  return (
    <Section title="In the code" term="evidence">
      {places.length ? (
        <EvidenceList state={state} places={places} icon={<CodeRoundedIcon sx={{ fontSize: 15 }} />} />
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
 * those their capabilities respect, through the rules they follow and the
 * mechanisms that apply to them. On a mechanism, those it respects itself; a
 * component respects none.
 */
export function constraintsOn(state: DocqetState, on: string[]): Constraint[] {
  const respected = new Set(onOf({ on }).flatMap(({ type, id }) => (type === "mechanism" ? (technicalDoc(state, `${type}:${id}`)?.respects ?? []) : [])));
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

/* The rubric reference's place for an outcome's quality, on the glossary. */
const qualityHref = (quality: string) => `${sectionHref("glossary", { tab: "rubric" })}#${quality}`;

/*
 * The expected outcomes it affects, in the rail: each says what it expects
 * in full, too long for one line, then its quality and level, linked to the
 * rubric. With none, the group isn't shown.
 */
export function OutcomeGroup({ label, affected }: { label: string; affected: Affected[] }) {
  const outcomes = affected.flatMap((a) => (a.kind === "outcome" ? [a] : []));
  if (!outcomes.length) return null;
  return (
    <RelatedGroup label={label} term="rubric">
      <Box component="ul" sx={{ display: "grid", gap: 1.25, mt: 0.5 }}>
        {outcomes.map(({ outcome, quality }) => (
          <Box component="li" key={outcome.id} sx={{ display: "grid", gap: 0.25, fontSize: 13.5, lineHeight: 1.45 }}>
            <span>&ldquo;{outcome.text}&rdquo;</span>
            <Box
              component="a"
              href={qualityHref(quality.id)}
              sx={{ fontSize: 12.5, color: "text.secondary", textDecoration: "none", "&:hover": { color: "primary.main" } }}
            >
              {quality.name} &middot; {STABILITY[outcome.level].name}
            </Box>
          </Box>
        ))}
      </Box>
    </RelatedGroup>
  );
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
