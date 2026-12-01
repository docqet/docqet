import Box from "@mui/material/Box";
import CodeRoundedIcon from "@mui/icons-material/CodeRounded";
import { LeftMark, gapKind } from "./LeftMark";
import { plainText } from "../markdown/Markdown";
import { CapabilityStability } from "../CapabilityLabel";
import { NAMES, TECHNICAL_NAMES } from "../names";
import { RiskBars, VERDICT_NAMES } from "../risk/RiskScore";
import { RiskWorkings } from "../popovers/RiskWorkings";
import { VERDICT_COLOR, profileBoxSx, type Claim } from "../risk/RiskProfile";
import { STABILITY } from "../stability/stability";
import { EvidenceList } from "../doc/EvidenceList";
import { RelatedGroup, type RelatedItem } from "../doc/Related";
import { AreaCrumb, CapabilityLink, Crumb, SectionCrumb, TrailSep } from "../doc/DocPage";
import { decisionHref, tradeoffHref } from "../Fields";
import { Section, Stat } from "../shell/layout";
import { docHref, sectionHref, type Section as NavSection } from "../../routes";
import {
  areaOfFeature,
  find,
  riskScore,
  technicalDoc,
  verdictOf,
  type Affected,
  type DocqetState,
  type EvidencePlace,
  type Gap,
  type HeldDecision,
  type Risk,
  type Tradeoff,
} from "../../state";

/*
 * What the pages of a gap, an open decision and a tradeoff share, so the
 * three read alike and as every doc page does: a trail from its section down
 * to what it's on, its figures, what it says, and beside that, always in
 * sight, what it's related to. They live here, by the gap's page, until the
 * shared parts in components/left take them over.
 */

/*
 * Where it sits, as a trail: its section, then what it's on, as a link,
 * with what that's in before it: a capability's area and feature, a
 * feature's area. A capability shows its level beside it.
 */
export function LeftTrail({
  state,
  section,
  label,
  subject,
}: {
  state: DocqetState;
  section: NavSection;
  label: string;
  subject: { type: string; id: string };
}) {
  return (
    <>
      <SectionCrumb section={section} label={label} />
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
 * A gap's or rated decision's figures: its risk, in its verdict's color,
 * with what the verdict means, and whether it breaks a claim, and where.
 * Each links to the part of the page that works it out.
 */
export function RiskFigures({ risk }: { risk: Risk }) {
  const breaking = risk.on.filter((o) => o.claim);
  return (
    <>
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
        note={VERDICT_NAMES[risk.verdict].means}
        href="#risk"
      />
      <Stat
        label="Claims"
        value={risk.claim ? "Breaks a claim" : "Breaks none"}
        tone={risk.claim ? "warn" : undefined}
        note={
          risk.claim
            ? risk.on.length === 1
              ? `On ${breaking[0].capability.name}`
              : `On ${breaking.length} of its ${risk.on.length} capabilities`
            : "Nothing it's on claims what it affects"
        }
        href="#risk"
      />
    </>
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
      title="Risk"
      term="risk"
      id="risk"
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

/* Where the code marks it, or that nothing does yet. */
export function InTheCode({ state, places }: { state: DocqetState; places: EvidencePlace[] }) {
  return (
    <Section title="In the code" term="evidence" count={places.length || undefined}>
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

/* The rubric reference's place for an outcome's quality, on the glossary. */
const qualityHref = (quality: string) => `${sectionHref("glossary", { tab: "rubric" })}#${quality}`;

/*
 * The expected outcomes it affects, in the rail: each says what it expects
 * in full, too long for one line, then its quality and level, linked to the
 * rubric. With none, the group isn't shown, unless `empty` says otherwise.
 */
export function OutcomeGroup({ label, affected, empty }: { label: string; affected: Affected[]; empty?: string }) {
  const outcomes = affected.flatMap((a) => (a.kind === "outcome" ? [a] : []));
  if (!outcomes.length) return empty ? <RelatedGroup label={label} term="rubric" empty={empty} /> : null;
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
 * and its score there, in its verdict's color. Just the capability it's on
 * is already in the trail, and its score is the risk figure, so then there
 * are none.
 */
export const scoredOn = (risk: Risk, subject: { type: string; id: string }): RelatedItem[] =>
  risk.on.length === 1 && subject.type === "capability" && risk.on[0].capability.id === subject.id
    ? []
    : risk.on.map((o) => ({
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
