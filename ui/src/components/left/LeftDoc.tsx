import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import CodeRoundedIcon from "@mui/icons-material/CodeRounded";
import { LeftMark, gapKind, type LeftKind } from "./LeftMark";
import { InlineMarkdown, plainText } from "../markdown/Markdown";
import { CapabilityStability } from "../CapabilityLabel";
import { NAMES, TECHNICAL_NAMES } from "../names";
import { RiskBars, VERDICT_NAMES } from "../risk/RiskScore";
import { RiskWorkings } from "../popovers/RiskWorkings";
import { VERDICT_COLOR, profileBoxSx, type Claim } from "../risk/RiskProfile";
import { STABILITY } from "../stability/stability";
import { capabilitiesOfSubject } from "../structure";
import { Term } from "../term/Term";
import type { TermId } from "../term/terms";
import { EvidenceList } from "../doc/EvidenceList";
import { RelatedGroup, personasOfCapabilities, type RelatedItem } from "../doc/Related";
import { AreaCrumb, CapabilityLink, Crumb, TrailSep, tabHref } from "../doc/DocPage";
import { decisionHref, tradeoffHref } from "../Fields";
import { Empty, PageHeader, Section, Stat } from "../shell/layout";
import { docHref, sectionHref, sideOfKind, sidedTitle, type Section as NavSection } from "../../routes";
import {
  areaOfFeature,
  find,
  riskScore,
  technicalDoc,
  verdictOf,
  type Affected,
  type Capability,
  type Constraint,
  type DocqetState,
  type EvidencePlace,
  type Gap,
  type HeldDecision,
  type Persona,
  type Risk,
  type Step,
  type Tradeoff,
  type Verdict,
} from "../../state";

/*
 * What the pages of a gap, an open decision and a tradeoff share, so the
 * three read alike and as every doc page does: a trail from its section down
 * to what it's on, its kind and name, its figures, then its tabs, About
 * first, and beside them, always in sight, what it's related to. They aren't
 * docs, so they have a header of their own, laid out as a doc's.
 */

/*
 * Where it sits, as a trail: its section, showing the side what it's on is
 * on, such as Technical gaps, then what it's on, as a link, with what that's
 * in before it: a capability's area and feature, a feature's area. A
 * capability shows its level beside it.
 */
export function LeftTrail({
  state,
  section,
  many,
  subject,
}: {
  state: DocqetState;
  section: NavSection;
  /* What the section lists, such as "gaps". */
  many: string;
  subject: { type: string; id: string };
}) {
  const side = sideOfKind(subject.type);
  return (
    <>
      <Crumb href={sectionHref(section, { kind: side })}>{sidedTitle(side, many)}</Crumb>
      <TrailSep />
      <SubjectTrail state={state} type={subject.type} id={subject.id} />
    </>
  );
}

/* What it's on, after what that's in, each a link; or just its ID when it isn't showing. */
function SubjectTrail({ state, type, id }: { state: DocqetState; type: string; id: string }) {
  if (type === "capability") {
    const capability = find(state.capabilities, id);
    if (!capability) return <span>{id}</span>;
    const feature = capability.feature ? find(state.features, capability.feature) : undefined;
    const area = areaOfFeature(state, feature);
    return (
      <>
        {area ? (
          <>
            <AreaCrumb state={state} id={area.id} />
            <TrailSep />
          </>
        ) : null}
        {feature ? (
          <>
            <Crumb href={docHref("feature", feature.id)} icon={NAMES.feature.icon}>
              {feature.name}
            </Crumb>
            <TrailSep />
          </>
        ) : null}
        <CapabilityLink capability={capability} />
      </>
    );
  }
  if (type === "feature") {
    const feature = find(state.features, id);
    if (!feature) return <span>{id}</span>;
    return (
      <>
        {feature.area ? (
          <>
            <AreaCrumb state={state} id={feature.area} />
            <TrailSep />
          </>
        ) : null}
        <Crumb href={docHref("feature", feature.id)} icon={NAMES.feature.icon}>
          {feature.name}
        </Crumb>
      </>
    );
  }
  if (type === "area") return find(state.areas, id) ? <AreaCrumb state={state} id={id} /> : <span>{id}</span>;
  if (type === "mechanism" || type === "component") {
    const doc = technicalDoc(state, `${type}:${id}`);
    if (!doc) return <span>{id}</span>;
    return (
      <Crumb href={docHref(type, id)} icon={TECHNICAL_NAMES[type].icon}>
        {doc.name}
      </Crumb>
    );
  }
  return <span>{id}</span>;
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

/*
 * What more it says, on its About tab, such as a tradeoff's drawback and
 * benefit; or that there's nothing more than its name and sentence, which
 * are the header's. A page whose About says nothing lands on the tab after.
 */
export function LeftAbout({ children }: { children?: ReactNode }) {
  return (
    <Box component="section" id="about" sx={{ display: "grid", gap: 2, mb: 4 }}>
      {children ?? <Empty>Nothing more is written about it than its name and sentence above.</Empty>}
    </Box>
  );
}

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
 * The constraints something on a capability, feature or area bears on: those
 * its capabilities respect, through the rules they follow and the mechanisms
 * that apply to them. On a mechanism, those it respects itself; a component
 * respects none.
 */
export function constraintsOn(state: DocqetState, subject: { type: string; id: string }): Constraint[] {
  if (subject.type === "mechanism" || subject.type === "component") {
    const ids = technicalDoc(state, `${subject.type}:${subject.id}`)?.respects ?? [];
    return state.constraints.filter((c) => ids.includes(c.id));
  }
  const capabilities = new Set(capabilitiesOfSubject(state, subject.type, subject.id).map((c) => c.id));
  return state.constraints.filter((c) => c.capabilities.some((id) => capabilities.has(id)));
}

/*
 * The personas who have the problems a capability, feature or area solves.
 * What's built on a mechanism or component isn't any one persona's, so then
 * there are none.
 */
export function personasOn(state: DocqetState, subject: { type: string; id: string }): Persona[] {
  if (subject.type === "mechanism" || subject.type === "component") return [];
  return personasOfCapabilities(state, capabilitiesOfSubject(state, subject.type, subject.id));
}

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

/* Open decisions by their topic, or with none, their question. */
export const relatedDecisions = (held: HeldDecision[]): RelatedItem[] =>
  held.map((h) => ({
    key: decisionHref(h),
    href: decisionHref(h),
    icon: <LeftMark kind="decision" size={15} decorative />,
    name: h.decision.topic ?? plainText(h.decision.question),
  }));

/*
 * The capabilities a risk is scored on, highest first, each with its level
 * and its score there, in its verdict's color, only when it's on several:
 * on one, its score is the risk figure. The capability it's on is in the
 * trail, so it's left out.
 */
export const scoredOn = (risk: Risk, subject: { type: string; id: string }): RelatedItem[] =>
  risk.on.length < 2
    ? []
    : risk.on
        .filter((o) => !(subject.type === "capability" && o.capability.id === subject.id))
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
