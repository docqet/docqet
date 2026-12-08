// docqet:implements capability:peek-at-a-related-doc
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import { CapabilityStability } from "../CapabilityLabel";
import { PersonaAvatar, personaNameAndRole } from "../Personas";
import { InlineMarkdown, plainText } from "../markdown/Markdown";
import { GapRiskMark, VERDICT_NAMES } from "../risk/RiskScore";
import { VERDICT_COLOR } from "../risk/RiskProfile";
import { IMPACT_NAMES, LIKELIHOOD_NAMES, REACH_NAMES } from "../risk/ImpactBadge";
import { RULE_STANDING_LABELS, plural } from "../names";
import { STABILITY, STABILITY_LEVEL_IDS, levelColor } from "../stability/stability";
import { stepCount } from "../steps/Steps";
import type { TermId } from "../term/terms";
import { gapsAcross } from "../../model";
import { capabilitiesOn } from "../structure";
import type { PeekAt } from "../../routes";
import {
  areaCapabilities,
  decisionsById,
  find,
  gapsById,
  outcomeBearing,
  outcomeDocId,
  refParts,
  type Affected,
  type CapabilityLevel,
  type Decision,
  type Doc,
  type DocqetState,
  type EvidencePlace,
  type Gap,
  type Level,
  type OutcomeStanding,
  type Problem,
  type Readiness,
  type Risk,
  type RiskAcross,
  type RuleStanding,
} from "../../state";
import { KINDS, type MapKind } from "../../pages/map/kinds";

/*
 * What the peek says about each kind of doc, so whoever is reading one page
 * can see, at a glance, what something else is, how it relates, and where it
 * stands, without leaving. The same shape for every kind: who or what it is,
 * its sentence, where it stands, three figures for what it's most related
 * to, then a section for each kind of thing it's related to, ranked so what
 * most wants attention comes first: what's at most risk, what's least ready,
 * what doesn't hold yet. Its page has the rest.
 */

/* One of where it stands, such as its readiness or a gap's risk. */
export type PeekCell = { label: string; value: ReactNode };

/* One of its three figures: what it's most related to, how many, and the section below that lists them. */
export type PeekCard = { label: string; value: ReactNode; section?: string };

/* A doc in a section, which the peek opens a peek at, with a mark after its name, such as its level, and a line under it, such as how a feature solves a problem. */
export type PeekRow = { at: PeekAt; after?: ReactNode; note?: string | null };

/*
 * One kind of thing it's related to, listed most wanting attention first, the
 * first few shown, the rest on `tab` of its page. What it lists is one of:
 * docs, a persona's problems, gaps with their risk, open decisions with
 * theirs, steps, places in the code, or lines of text, such as expected
 * outcomes.
 */
export type PeekSection = {
  id: string;
  label: string;
  term?: TermId;
  count: number;
  tab?: string;
  rows?: PeekRow[];
  problems?: Problem[];
  gaps?: RiskAcross<Gap>;
  decisions?: Decision[];
  steps?: Readiness;
  places?: EvidencePlace[];
  lines?: string[];
};

export type Summary = {
  /* Its name as shown, which for a gap, tradeoff or decision can hold Markdown, and as plain text, for what reads it aloud. */
  name: ReactNode;
  title: string;
  picture?: ReactNode;
  role?: string | null;
  /* What it sits in, outermost first, such as a capability's area and feature. */
  where?: PeekAt[];
  /* What it is in a sentence, where that isn't its description, such as a decision's question. */
  description?: ReactNode;
  /* Short things it says beside its sentence, such as a tradeoff's benefit and drawback. */
  facts?: PeekCell[];
  /* Readiness, for the kinds that have one, which the peek shows as a doc's header does; or where it stands otherwise. */
  readiness?: Readiness;
  status?: PeekCell[];
  cards: PeekCard[];
  sections: PeekSection[];
};

/* What each kind is called, in the peek's header and in how it relates to the page. */
export const PEEK_KINDS: Record<PeekAt["kind"], { one: string; term: TermId }> = {
  area: { one: "Area", term: "area" },
  feature: { one: "Feature", term: "feature" },
  capability: { one: "Capability", term: "capability" },
  concept: { one: "Concept", term: "concept" },
  persona: { one: "Persona", term: "persona" },
  problem: { one: "Problem", term: "problem" },
  constraint: { one: "Constraint", term: "constraint" },
  initiative: { one: "Initiative", term: "initiative" },
  mechanism: { one: "Mechanism", term: "mechanism" },
  component: { one: "Component", term: "component" },
  rule: { one: "Rule", term: "rule" },
  gap: { one: "Gap", term: "gap" },
  decision: { one: "Open decision", term: "open-decision" },
  tradeoff: { one: "Tradeoff", term: "tradeoff" },
  quality: { one: "Quality", term: "quality" },
  outcome: { one: "Expected outcome", term: "outcome" },
};

/* Every doc of a kind that's showing. */
export function docsOf(state: DocqetState, kind: PeekAt["kind"]): Doc[] {
  switch (kind) {
    case "area":
      return state.areas;
    case "feature":
      return state.features;
    case "capability":
      return state.capabilities;
    case "concept":
      return state.concepts;
    case "persona":
      return state.personas;
    case "problem":
      return state.problems;
    case "constraint":
      return state.constraints;
    case "initiative":
      return state.initiatives;
    case "mechanism":
      return state.mechanisms;
    case "component":
      return state.components;
    case "rule":
      return state.rules;
    case "gap":
      return state.gaps;
    case "decision":
      return state.decisions;
    case "tradeoff":
      return state.tradeoffs;
    case "quality":
      return state.qualities;
    case "outcome":
      return state.outcomes;
  }
}

export const peekDoc = (state: DocqetState, at: PeekAt): Doc | undefined => find(docsOf(state, at.kind), at.id);

/* What's at the other end, as docs to peek at, those showing only, each once. */
const ats = (state: DocqetState, kind: PeekAt["kind"], ids: (string | null | undefined)[]): PeekAt[] =>
  [...new Set(ids.filter((id): id is string => !!id))].flatMap((id) => (find(docsOf(state, kind), id) ? [{ kind, id }] : []));

/* Docs named by reference, such as `capability:deposits`, as docs to peek at. */
const refsOf = (state: DocqetState, refs: string[]): PeekAt[] =>
  refs.flatMap((ref) => {
    const { type, id } = refParts(ref);
    return type in PEEK_KINDS ? ats(state, type as PeekAt["kind"], [id]) : [];
  });

const rows = (ats: PeekAt[]): PeekRow[] => ats.map((at) => ({ at }));

/* ——— Marks after a row's name ——— */

const quietSx = { fontSize: 12, color: "text.secondary", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" } as const;

/* How ready something is, as a figure, or that nothing's started. */
function ReadyText({ readiness }: { readiness: Readiness }) {
  return (
    <Box component="span" sx={quietSx}>
      {readiness.percent === null ? "Not started" : `${Math.round(readiness.percent)}%`}
    </Box>
  );
}

/* How a capability stands on a rule or constraint it follows, in a word, a warning where it doesn't hold. */
function StandingText({ standing }: { standing: RuleStanding | undefined }) {
  if (!standing) return null;
  return (
    <Box component="span" sx={[quietSx, standing === "gap" ? { color: "warning.main" } : {}]}>
      {standing === "gap" ? "Not held" : RULE_STANDING_LABELS[standing].replace("Held, ", "")}
    </Box>
  );
}

/* The level that expects an outcome, by name, in its color. */
function LevelText({ level }: { level: Level }) {
  return (
    <Box component="span" sx={[quietSx, { color: levelColor(level) }]}>
      {STABILITY[level].name}
    </Box>
  );
}

/* Where an outcome stands for a capability, in a word or two, a warning where it isn't met. */
function OutcomeStandingText({ standing }: { standing: OutcomeStanding["standing"] }) {
  return (
    <Box component="span" sx={[quietSx, standing === "gap" ? { color: "warning.main" } : standing === "open" ? { color: "decision.main" } : {}]}>
      {OUTCOME_STANDING_WORDS[standing]}
    </Box>
  );
}

export const OUTCOME_STANDING_WORDS: Record<OutcomeStanding["standing"], string> = {
  gap: "Not met",
  tradeoff: "Not met, by choice",
  open: "Open",
  evidence: "Met, with evidence",
  trust: "Met, on trust",
  "not-expected": "Not expected",
};

function Warn({ children }: { children: ReactNode }) {
  return (
    <Box component="span" sx={[quietSx, { color: "warning.main" }]}>
      {children}
    </Box>
  );
}

/*
 * A gap's or decision's risk where it stands: its score and bars, whose
 * popover works it out, and its verdict. When nothing it's on is started,
 * there's no score to work out, so hovering says how it's rated instead.
 */
function RiskCell({ risk }: { risk: Risk }) {
  const on = risk.on[0] ?? null;
  const rated = `Rated ${IMPACT_NAMES[risk.impact].name.toLowerCase()}, ${LIKELIHOOD_NAMES[risk.likelihood].name.toLowerCase()}, reaching ${REACH_NAMES[risk.reach].name.toLowerCase()}. Nothing it's on is started, so it scores 0 of 100.`;
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
      {on ? (
        <GapRiskMark risk={risk} on={on} />
      ) : (
        <Tooltip title={rated}>
          <Box component="span" tabIndex={0} sx={{ color: "text.disabled", cursor: "help" }}>
            Not scored
          </Box>
        </Tooltip>
      )}
      {on ? (
        <Box component="span" sx={{ fontSize: 12.5, fontWeight: 600, color: VERDICT_COLOR[risk.verdict] }}>
          {VERDICT_NAMES[risk.verdict].name}
        </Box>
      ) : null}
    </Box>
  );
}

/* ——— Ranking ——— */

const rankLevel = (level: CapabilityLevel) => (level ? STABILITY_LEVEL_IDS.indexOf(level) : -1);
/* Least ready first, nothing started first of all. */
const byReadiness = (a: { readiness: Readiness }, b: { readiness: Readiness }) => (a.readiness.percent ?? -1) - (b.readiness.percent ?? -1);

/* Capabilities, lowest level first, drafts first of all, each with its level. */
function capabilityRows(state: DocqetState, ids: string[], after?: (id: string) => ReactNode, first?: (id: string) => boolean): PeekRow[] {
  return ids
    .flatMap((id) => find(state.capabilities, id) ?? [])
    .filter((c, i, all) => all.findIndex((x) => x.id === c.id) === i)
    .sort((a, b) => Number(first?.(b.id) ?? 0) - Number(first?.(a.id) ?? 0) || rankLevel(a.stability) - rankLevel(b.stability))
    .map((c) => ({
      at: { kind: "capability", id: c.id },
      after: after ? after(c.id) : <CapabilityStability level={c.stability} name={c.name} focusable={false} />,
    }));
}

/* Features, least ready first, each with its readiness, and how it solves a problem, if it says. */
function featureRows(state: DocqetState, ids: string[], how?: (id: string) => string | null): PeekRow[] {
  return ats(state, "feature", ids)
    .map((at) => find(state.features, at.id)!)
    .sort(byReadiness)
    .map((f) => ({ at: { kind: "feature", id: f.id }, after: <ReadyText readiness={f.readiness} />, note: how?.(f.id) }));
}

/* Personas, least ready for first, each with their readiness. */
function personaRows(state: DocqetState, ids: string[]): PeekRow[] {
  return ats(state, "persona", ids)
    .map((at) => find(state.personas, at.id)!)
    .sort(byReadiness)
    .map((p) => ({ at: { kind: "persona", id: p.id }, after: <ReadyText readiness={p.readiness} /> }));
}

/* Problems, least solved first. */
const problemsRanked = (state: DocqetState, ids: string[]) => ids.flatMap((id) => find(state.problems, id) ?? []).sort(byReadiness);

/* Open decisions, riskiest first, those not rated last. */
const decisionsRanked = (decisions: Decision[]) => [...decisions].sort((a, b) => (b.risk?.score ?? -1) - (a.risk?.score ?? -1));

/* ——— Sections every kind shares ——— */

const gapsSection = (gaps: RiskAcross<Gap>, tab?: string): PeekSection => ({ id: "gaps", label: "Gaps", term: "gap", count: gaps.items.length, gaps, tab });
const decisionsSection = (decisions: Decision[], tab?: string): PeekSection => ({
  id: "decisions",
  label: "Open decisions",
  term: "open-decision",
  count: decisions.length,
  decisions: decisionsRanked(decisions),
  tab,
});
const tradeoffsSection = (state: DocqetState, ids: string[], tab?: string): PeekSection => {
  const items = ats(state, "tradeoff", ids);
  return { id: "tradeoffs", label: "Tradeoffs", term: "tradeoff", count: items.length, rows: rows(items), tab };
};
const stepsSection = (readiness: Readiness): PeekSection => ({
  id: "steps",
  label: "Steps",
  term: "step",
  count: stepCount(readiness),
  steps: readiness,
  tab: "steps",
});
const rowsSection = (id: string, label: string, term: TermId | undefined, items: PeekRow[], tab?: string): PeekSection => ({
  id,
  label,
  term,
  count: items.length,
  rows: items,
  tab,
});
const placesSection = (places: EvidencePlace[], tab: string): PeekSection => ({
  id: "code",
  label: "In the code",
  term: "evidence",
  count: places.length,
  places,
  tab,
});
/* The expected outcomes something affects, each with the level that expects it. */
const outcomeRows = (affected: Affected[]): PeekRow[] =>
  affected.flatMap((a) =>
    a.kind === "outcome" ? [{ at: { kind: "outcome", id: outcomeDocId(a.outcome.id) }, after: <LevelText level={a.outcome.level} /> }] : [],
  );

/* How many of some capabilities hold to what they follow, of how many, as "3 / 4". */
const held = (standings: Record<string, RuleStanding>, ids: string[]) =>
  ids.length ? `${ids.filter((id) => standings[id] !== "gap").length} / ${ids.length}` : "0";

const placesText = (n: number) => (n ? plural(n, "place", "places") : "Not marked");
const side = (kind: "product" | "technical") => (kind === "technical" ? "Technical" : "Product");

/* What the peek says about a doc, or null when it isn't showing. Sections with nothing in them are left out. */
export function summarize(state: DocqetState, at: PeekAt): Summary | null {
  const s = summary(state, at);
  return s ? { ...s, sections: s.sections.filter((x) => x.count > 0) } : null;
}

function summary(state: DocqetState, at: PeekAt): Summary | null {
  const doc = peekDoc(state, at);
  if (!doc) return null;
  const base = { name: doc.name, title: doc.name };
  switch (at.kind) {
    case "persona": {
      const p = find(state.personas, at.id)!;
      const capabilities = p.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
      const problems = problemsRanked(state, p.problems);
      const { name, role } = personaNameAndRole(p);
      return {
        name,
        title: name,
        role,
        picture: <PersonaAvatar persona={p} size={40} />,
        readiness: p.readiness,
        cards: [
          { label: "Problems", value: problems.length, section: "problems" },
          { label: "Features", value: ats(state, "feature", p.features).length, section: "features" },
          { label: "Capabilities", value: capabilities.length, section: "capabilities" },
        ],
        sections: [
          { id: "problems", label: "Problems", term: "problem", count: problems.length, problems, tab: "problems" },
          rowsSection("features", "Features that serve them", "feature", featureRows(state, p.features), "serves"),
          rowsSection("capabilities", "Capabilities that serve them", "capability", capabilityRows(state, p.capabilities), "serves"),
          gapsSection(p.readiness.gaps, "gaps"),
          decisionsSection(decisionsById(state, p.decisions), "decisions"),
          stepsSection(p.readiness),
          rowsSection("initiatives", "Initiatives", "initiative", rows(ats(state, "initiative", p.initiatives))),
        ],
      };
    }
    case "problem": {
      const p = find(state.problems, at.id)!;
      const features = p.features.map((f) => f.feature);
      const constraints = [...p.constraints].sort((a, b) => Number(b.unaddressed) - Number(a.unaddressed));
      return {
        ...base,
        readiness: p.readiness,
        cards: [
          { label: "Personas who have it", value: ats(state, "persona", p.personas).length, section: "personas" },
          { label: "Features solving it", value: ats(state, "feature", features).length, section: "features" },
          {
            label: "Constraints",
            value: ats(
              state,
              "constraint",
              constraints.map((c) => c.constraint),
            ).length,
            section: "constraints",
          },
        ],
        sections: [
          rowsSection(
            "features",
            "Solved by",
            "feature",
            featureRows(state, features, (id) => p.features.find((f) => f.feature === id)?.how ?? null),
            "solves",
          ),
          rowsSection("personas", "Who has it", "persona", personaRows(state, p.personas)),
          rowsSection("capabilities", "Capabilities", "capability", capabilityRows(state, p.capabilities), "solves"),
          rowsSection(
            "constraints",
            "Subject to",
            "constraint",
            constraints.flatMap((c) =>
              find(state.constraints, c.constraint)
                ? [{ at: { kind: "constraint", id: c.constraint }, after: c.unaddressed ? <Warn>Nothing keeps to it</Warn> : null }]
                : [],
            ),
          ),
          gapsSection(p.readiness.gaps, "gaps"),
          decisionsSection(decisionsById(state, p.decisions), "decisions"),
          stepsSection(p.readiness),
        ],
      };
    }
    case "constraint": {
      const c = find(state.constraints, at.id)!;
      const followers = c.followers.filter((id) => find(state.capabilities, id));
      const respected = refsOf(state, c.respectedBy);
      return {
        ...base,
        description: c.description ? undefined : c.why ? <InlineMarkdown text={c.why} /> : undefined,
        facts: c.source ? [{ label: "Comes from", value: <InlineMarkdown text={c.source} /> }] : undefined,
        status: [
          { label: "Held by", value: held(c.standings, followers) },
          { label: "With evidence", value: followers.filter((id) => c.standings[id] === "evidence").length },
          { label: "In the code", value: placesText(c.evidence.implements.length + c.evidence.verifies.length) },
        ],
        cards: [
          { label: "Problems subject to it", value: ats(state, "problem", c.problems).length, section: "problems" },
          { label: "Gaps", value: c.gaps.filter((id) => find(state.gaps, id)).length, section: "gaps" },
          { label: "Respected by", value: respected.length, section: "respects" },
        ],
        sections: [
          rowsSection(
            "followers",
            "Followed by",
            "capability",
            capabilityRows(
              state,
              followers,
              (id) => <StandingText standing={c.standings[id]} />,
              (id) => c.standings[id] === "gap",
            ),
            "followers",
          ),
          gapsSection(gapsAcross(gapsById(state, c.gaps)), "followers"),
          rowsSection("respects", "Respected by", undefined, rows(respected), "respects"),
          rowsSection("problems", "Problems subject to it", "problem", rows(ats(state, "problem", c.problems))),
          decisionsSection(decisionsById(state, c.decisions)),
        ],
      };
    }
    case "initiative": {
      const i = find(state.initiatives, at.id)!;
      const capabilities = i.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
      return {
        ...base,
        readiness: i.readiness,
        cards: [
          { label: "Personas it's for", value: ats(state, "persona", i.personas).length, section: "personas" },
          { label: "Features", value: ats(state, "feature", i.features).length, section: "features" },
          { label: "Capabilities", value: capabilities.length, section: "capabilities" },
        ],
        sections: [
          rowsSection("capabilities", "Capabilities", "capability", capabilityRows(state, i.capabilities), "capabilities"),
          rowsSection("features", "Features", "feature", featureRows(state, i.features), "capabilities"),
          rowsSection("personas", "For", "persona", personaRows(state, i.personas)),
          gapsSection(i.readiness.gaps, "gaps"),
          stepsSection(i.readiness),
        ],
      };
    }
    case "area": {
      const a = find(state.areas, at.id)!;
      const capabilities = areaCapabilities(state, a);
      const personas = [...new Set(capabilities.flatMap((c) => c.personas))];
      return {
        ...base,
        readiness: a.readiness,
        cards: [
          { label: "Features", value: ats(state, "feature", a.features).length, section: "features" },
          { label: "Capabilities", value: capabilities.length, section: "capabilities" },
          { label: "Personas served", value: ats(state, "persona", personas).length, section: "personas" },
        ],
        sections: [
          rowsSection("features", "Features", "feature", featureRows(state, a.features), "features"),
          rowsSection(
            "capabilities",
            "Capabilities",
            "capability",
            capabilityRows(
              state,
              capabilities.map((c) => c.id),
            ),
            "features",
          ),
          gapsSection(a.readiness.gaps, "gaps"),
          decisionsSection(decisionsById(state, a.decisions), "decisions"),
          tradeoffsSection(state, a.tradeoffs, "tradeoffs"),
          stepsSection(a.readiness),
          rowsSection("personas", "Personas served", "persona", personaRows(state, personas)),
        ],
      };
    }
    case "feature": {
      const f = find(state.features, at.id)!;
      const capabilities = f.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
      const problems = f.solves.map((s) => s.problem);
      const personas = [...new Set(capabilities.flatMap((c) => c.personas))];
      return {
        ...base,
        where: ats(state, "area", [f.area]),
        readiness: f.readiness,
        cards: [
          { label: "Capabilities", value: capabilities.length, section: "capabilities" },
          { label: "Problems solved", value: ats(state, "problem", problems).length, section: "problems" },
          { label: "Personas served", value: ats(state, "persona", personas).length, section: "personas" },
        ],
        sections: [
          rowsSection("capabilities", "Capabilities", "capability", capabilityRows(state, f.capabilities), "capabilities"),
          rowsSection(
            "problems",
            "Solves",
            "problem",
            problemsRanked(state, problems).map((p) => ({
              at: { kind: "problem", id: p.id },
              after: <ReadyText readiness={p.readiness} />,
              note: f.solves.find((s) => s.problem === p.id)?.how,
            })),
          ),
          gapsSection(f.readiness.gaps, "gaps"),
          decisionsSection(decisionsById(state, f.decisions), "decisions"),
          tradeoffsSection(state, f.tradeoffs, "tradeoffs"),
          stepsSection(f.readiness),
          rowsSection("personas", "Personas served", "persona", personaRows(state, personas)),
        ],
      };
    }
    case "capability": {
      const c = find(state.capabilities, at.id)!;
      const feature = c.feature ? find(state.features, c.feature) : undefined;
      const standings = { ...c.ruleStandings, ...c.constraintStandings };
      const follows = [...ats(state, "rule", c.rules), ...ats(state, "constraint", c.constraints)].sort(
        (a, b) => Number(standings[b.id] === "gap") - Number(standings[a.id] === "gap"),
      );
      return {
        ...base,
        where: [...ats(state, "area", [feature?.area]), ...ats(state, "feature", [c.feature])],
        readiness: c.readiness,
        cards: [
          { label: "Problems it solves", value: ats(state, "problem", c.solves).length, section: "problems" },
          { label: "Personas served", value: ats(state, "persona", c.personas).length, section: "personas" },
          {
            label: "Rules held",
            value: held(
              standings,
              follows.map((f) => f.id),
            ),
            section: "rules",
          },
        ],
        sections: [
          rowsSection(
            "rules",
            "Follows",
            "rule",
            follows.map((f) => ({ at: f, after: <StandingText standing={standings[f.id]} /> })),
            "rules",
          ),
          gapsSection(c.readiness.gaps, "gaps"),
          decisionsSection(decisionsById(state, c.decisions), "decisions"),
          tradeoffsSection(state, c.tradeoffs, "tradeoffs"),
          rowsSection("built", "Built by", "component", rows(refsOf(state, c.builtBy)), "built"),
          stepsSection(c.readiness),
          rowsSection(
            "problems",
            "Solves",
            "problem",
            problemsRanked(state, c.solves).map((p) => ({ at: { kind: "problem", id: p.id }, after: <ReadyText readiness={p.readiness} /> })),
          ),
          rowsSection("personas", "Serves", "persona", personaRows(state, c.personas)),
        ],
      };
    }
    case "rule": {
      const r = find(state.rules, at.id)!;
      const followers = r.capabilities.filter((id) => find(state.capabilities, id));
      const gaps = gapsAcross(gapsById(state, r.gaps));
      return {
        ...base,
        status: [
          { label: "Held by", value: held(r.standings, followers) },
          { label: "With evidence", value: followers.filter((id) => r.standings[id] === "evidence").length },
          { label: "In the code", value: placesText(r.evidence.implements.length + r.evidence.verifies.length) },
        ],
        cards: [
          { label: "Followed by", value: followers.length, section: "followers" },
          { label: "Gaps", value: gaps.items.length, section: "gaps" },
          { label: "Concepts", value: ats(state, "concept", r.concepts).length, section: "concepts" },
        ],
        sections: [
          rowsSection(
            "followers",
            "Followed by",
            "capability",
            capabilityRows(
              state,
              followers,
              (id) => <StandingText standing={r.standings[id]} />,
              (id) => r.standings[id] === "gap",
            ),
            "followers",
          ),
          gapsSection(gaps, "followers"),
          rowsSection("concepts", "Uses", "concept", rows(ats(state, "concept", r.concepts))),
          rowsSection("constraints", "Respects", "constraint", rows(ats(state, "constraint", r.respects))),
        ],
      };
    }
    case "concept": {
      const c = find(state.concepts, at.id)!;
      const rules = c.rules.flatMap((id) => find(state.rules, id) ?? []).sort((a, b) => Number(b.gaps.length > 0) - Number(a.gaps.length > 0));
      /* A concept has no gaps of its own: those it shows say a rule about it doesn't hold yet. */
      const gaps = gapsAcross([...new Map(rules.flatMap((r) => gapsById(state, r.gaps)).map((g) => [g.id, g])).values()]);
      const confused = c.confusedWith ?? [];
      return {
        ...base,
        facts: confused.length
          ? [
              {
                label: "Not to be confused with",
                value: confused.map((x) => (x.concept ? (find(state.concepts, x.concept)?.name ?? x.concept) : x.term)).join(", "),
              },
            ]
          : undefined,
        cards: [
          { label: "Capabilities", value: ats(state, "capability", c.capabilities).length, section: "capabilities" },
          { label: "Rules", value: rules.length, section: "rules" },
          { label: "Rules not held", value: rules.filter((r) => r.gaps.length).length, section: "rules" },
        ],
        sections: [
          rowsSection(
            "rules",
            "Rules",
            "rule",
            rules.map((r) => ({ at: { kind: "rule", id: r.id }, after: r.gaps.length ? <Warn>Not held</Warn> : null })),
            "rules",
          ),
          rowsSection("capabilities", "Used by", "capability", capabilityRows(state, c.capabilities), "used"),
          gapsSection(gaps, "rules"),
        ],
      };
    }
    case "component":
    case "mechanism": {
      const t = find(at.kind === "component" ? state.components : state.mechanisms, at.id)!;
      const evidence = t.evidence.implements.length + t.evidence.verifies.length;
      const capabilities = ats(state, "capability", t.capabilities);
      const constraints = ats(state, "constraint", t.respects);
      const parts = ats(state, "component", t.parts);
      return {
        ...base,
        where: at.kind === "component" ? ats(state, "component", [t.within]) : undefined,
        status: [
          { label: "In the code", value: placesText(evidence) },
          at.kind === "component"
            ? { label: "Parts", value: parts.length }
            : { label: "Applies to", value: t.applies === "product" ? "The product" : "Its project" },
        ],
        cards: [
          { label: "Capabilities it serves", value: capabilities.length, section: "capabilities" },
          { label: "Gaps", value: t.risk.items.length, section: "gaps" },
          at.kind === "component"
            ? { label: "Parts", value: parts.length, section: "parts" }
            : { label: "Constraints", value: constraints.length, section: "constraints" },
        ],
        sections: [
          gapsSection(t.risk, "open"),
          rowsSection("capabilities", "Serves", "capability", capabilityRows(state, t.capabilities)),
          tradeoffsSection(state, t.tradeoffs, "tradeoffs"),
          decisionsSection(decisionsById(state, t.decisions), "open"),
          rowsSection("parts", "Parts", "component", rows(parts)),
          rowsSection("constraints", "Respects", "constraint", rows(constraints)),
        ],
      };
    }
    case "gap": {
      const g = find(state.gaps, at.id)!;
      const rules = g.affected.flatMap((a) => (a.kind === "rule" ? [a.rule.id] : []));
      const constraints = g.affected.flatMap((a) => (a.kind === "constraint" ? [a.constraint.id] : []));
      const short = [...rows(ats(state, "rule", rules)), ...rows(ats(state, "constraint", constraints))];
      const outcomes = outcomeRows(g.affected);
      const on = refsOf(state, g.on);
      return {
        ...base,
        title: plainText(g.name),
        status: [
          { label: "Risk", value: <RiskCell risk={g.risk} /> },
          { label: "Side", value: side(g.kind) },
          { label: "In the code", value: placesText(g.places.length) },
        ],
        cards: [
          { label: "On", value: on.length, section: "on" },
          { label: "Falls short of", value: short.length + outcomes.length, section: "short" },
          { label: "Waits on", value: g.decisions.length, section: "decisions" },
        ],
        sections: [
          rowsSection("on", "On", undefined, onRows(state, on)),
          { id: "short", label: "Falls short of", count: short.length + outcomes.length, rows: [...short, ...outcomes] },
          decisionsSection(g.decisions),
          placesSection(g.places, "code"),
        ],
      };
    }
    case "decision": {
      const d = find(state.decisions, at.id)!;
      const affected = (type: "gap" | "tradeoff") => d.affects.filter((ref) => ref.startsWith(`${type}:`)).map((ref) => refParts(ref).id);
      const gaps = gapsAcross(gapsById(state, affected("gap")));
      const tradeoffs = ats(state, "tradeoff", affected("tradeoff"));
      const on = refsOf(state, d.on);
      return {
        ...base,
        title: plainText(d.name),
        description: <InlineMarkdown text={d.question} />,
        status: [
          {
            label: "Risk",
            value: d.risk ? (
              <RiskCell risk={d.risk} />
            ) : (
              <Box component="span" sx={{ color: "text.disabled" }}>
                Not rated
              </Box>
            ),
          },
          { label: "Side", value: side(d.kind) },
          { label: "Holds up", value: gaps.items.length + tradeoffs.length },
        ],
        cards: [
          { label: "On", value: on.length, section: "on" },
          { label: "Gaps held up", value: gaps.items.length, section: "gaps" },
          { label: "Tradeoffs held up", value: tradeoffs.length, section: "tradeoffs" },
        ],
        sections: [
          rowsSection("on", "On", undefined, onRows(state, on)),
          rowsSection(
            "problems",
            "Problems",
            "problem",
            problemsRanked(
              state,
              capabilitiesOn(state, d.on).flatMap((c) => c.solves),
            )
              .filter((p) => !d.on.includes(`problem:${p.id}`))
              .map((p) => ({ at: { kind: "problem", id: p.id }, after: <ReadyText readiness={p.readiness} /> })),
          ),
          { ...gapsSection(gaps), label: "Gaps it holds up" },
          { ...rowsSection("tradeoffs", "Tradeoffs it holds up", "tradeoff", rows(tradeoffs)) },
        ],
      };
    }
    case "outcome": {
      const o = find(state.outcomes, at.id)!;
      const b = outcomeBearing(state, o.outcome);
      const notMet = b.expectedBy.filter((e) => e.standing.standing === "gap");
      const met = b.expectedBy.filter((e) => e.standing.standing === "evidence" || e.standing.standing === "trust");
      const standingOf = (id: string) => b.expectedBy.find((e) => e.capability.id === id)?.standing.standing;
      return {
        ...base,
        where: [{ kind: "quality", id: o.quality.id }],
        facts: [
          {
            label: "Expected",
            value: o.outcome.until
              ? `From ${STABILITY[o.outcome.level].name} through ${STABILITY[o.outcome.until].name}`
              : `From ${STABILITY[o.outcome.level].name} up`,
          },
        ],
        status: [
          { label: "Expected by", value: plural(b.expectedBy.length, "capability", "capabilities") },
          { label: "Met", value: `${met.length} / ${b.expectedBy.length}` },
          { label: "Not met", value: notMet.length ? <Warn>{notMet.length}</Warn> : 0 },
        ],
        cards: [
          { label: "Expected by", value: b.expectedBy.length, section: "capabilities" },
          { label: "Gaps", value: b.gaps.length, section: "gaps" },
          { label: "Met by", value: b.metBy.length, section: "met-by" },
        ],
        sections: [
          rowsSection(
            "capabilities",
            "Expected by",
            "capability",
            capabilityRows(
              state,
              b.expectedBy.map((e) => e.capability.id),
              (id) => <OutcomeStandingText standing={standingOf(id) ?? "trust"} />,
              (id) => standingOf(id) === "gap",
            ),
            "capabilities",
          ),
          gapsSection(gapsAcross(b.gaps), "gaps"),
          tradeoffsSection(
            state,
            b.tradeoffs.map((t) => t.id),
          ),
          decisionsSection(b.decisions),
          rowsSection(
            "met-by",
            "Met by",
            undefined,
            b.metBy.map((t) => ({ at: { kind: t.kind, id: t.id } })),
          ),
          { id: "looks", label: "How it might look", count: o.outcome.implementation.length, lines: o.outcome.implementation.map((e) => e.text) },
        ],
      };
    }
    case "quality": {
      const q = find(state.qualities, at.id)!;
      const outcomes = state.outcomes.filter((o) => o.quality.id === q.id);
      const bearing = outcomes.map((o) => ({ o, b: outcomeBearing(state, o.outcome) }));
      const notMet = bearing.filter(({ b }) => b.expectedBy.some((e) => e.standing.standing === "gap"));
      const gaps = [...new Map(bearing.flatMap(({ b }) => b.gaps).map((g) => [g.id, g])).values()];
      return {
        ...base,
        description: q.quality.question,
        facts: [{ label: "Why it matters", value: q.quality.why }],
        status: [
          { label: "Outcomes", value: outcomes.length },
          { label: "Not met somewhere", value: notMet.length ? <Warn>{notMet.length}</Warn> : 0 },
        ],
        cards: [
          { label: "Outcomes", value: outcomes.length, section: "outcomes" },
          { label: "Not met somewhere", value: notMet.length, section: "outcomes" },
          { label: "Gaps", value: gaps.length, section: "gaps" },
        ],
        sections: [
          rowsSection(
            "outcomes",
            "Outcomes",
            "outcome",
            [...notMet, ...bearing.filter((x) => !notMet.includes(x))].map(({ o, b }) => ({
              at: { kind: "outcome", id: o.id },
              after: b.expectedBy.some((e) => e.standing.standing === "gap") ? <Warn>Not met</Warn> : <LevelText level={o.outcome.level} />,
            })),
            "outcomes",
          ),
          gapsSection(gapsAcross(gaps), "gaps"),
        ],
      };
    }
    case "tradeoff": {
      const t = find(state.tradeoffs, at.id)!;
      const on = refsOf(state, t.on);
      const outcomes = outcomeRows(t.affected);
      return {
        ...base,
        title: plainText(t.name),
        facts: [
          ...(t.benefit ? [{ label: "Benefit", value: <InlineMarkdown text={t.benefit} /> }] : []),
          { label: "Drawback", value: <InlineMarkdown text={t.drawback} /> },
        ],
        status: [
          { label: "Side", value: side(t.kind) },
          { label: "Waits on", value: plural(t.decisions.length, "decision", "decisions") },
          { label: "In the code", value: placesText(t.places.length) },
        ],
        cards: [
          { label: "On", value: on.length, section: "on" },
          { label: "Waits on", value: t.decisions.length, section: "decisions" },
          { label: "In the code", value: t.places.length, section: "code" },
        ],
        sections: [
          rowsSection("on", "On", undefined, onRows(state, on)),
          rowsSection("outcomes", "Falls short of on purpose", "outcome", outcomes),
          decisionsSection(t.decisions),
          placesSection(t.places, "code"),
        ],
      };
    }
  }
}

/* What a gap, tradeoff or decision is on, a capability with its level. */
function onRows(state: DocqetState, on: PeekAt[]): PeekRow[] {
  return on.map((at) => {
    const c = at.kind === "capability" ? find(state.capabilities, at.id) : undefined;
    return { at, after: c ? <CapabilityStability level={c.stability} name={c.name} focusable={false} /> : undefined };
  });
}

/* ——— How it relates to the page ——— */

const mapKinds = Object.keys(KINDS) as MapKind[];
const isMapKind = (kind: PeekAt["kind"]): kind is MapKind => (mapKinds as string[]).includes(kind);

/* What the page is, in "this capability", and what the peek shows, in "it" or, for a persona, "them". */
const thisOne = (at: PeekAt) => `this ${PEEK_KINDS[at.kind].one.toLowerCase()}`;
const pronoun = (at: PeekAt) => (at.kind === "persona" ? "them" : "it");
const capitalized = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* How it relates to the page, in a line, and anything more it says about that, such as how a feature solves a problem. */
export type Relation = { line: string; note?: string };

/*
 * How the doc the peek shows, `at`, relates to `here`, the page's or the peek
 * it was opened from, read from `here`, such as "This capability follows it
 * · not held yet", or, given `hereName`, "Deposits follows it", or null when
 * they aren't related directly.
 */
export function relationTo(state: DocqetState, here: PeekAt, at: PeekAt, hereName?: string): Relation | null {
  const self = hereName ?? thisOne(here);
  const ref = `${at.kind}:${at.id}`;
  const hereRef = `${here.kind}:${here.id}`;
  /* What a capability follows, with how it stands on it, from either side. */
  const standing = (capability: string, followed: PeekAt): string => {
    const c = find(state.capabilities, capability);
    const s = followed.kind === "rule" ? c?.ruleStandings[followed.id] : followed.kind === "constraint" ? c?.constraintStandings[followed.id] : undefined;
    return s ? ` · ${RULE_STANDING_LABELS[s].toLowerCase()}` : "";
  };
  /* How a feature solves a problem, as it says. */
  const how = (feature: string, problem: string) => find(state.features, feature)?.solves.find((s) => s.problem === problem)?.how ?? undefined;
  const note = (): string | undefined => {
    if (here.kind === "feature" && at.kind === "problem") return how(here.id, at.id);
    if (here.kind === "problem" && at.kind === "feature") return how(at.id, here.id);
    return undefined;
  };
  const suffix = () => (here.kind === "capability" ? standing(here.id, at) : at.kind === "capability" ? standing(at.id, here) : "");

  /* Where one sits in the other. */
  const inside: [PeekAt["kind"], PeekAt["kind"], (id: string) => string | null | undefined][] = [
    ["capability", "feature", (id) => find(state.capabilities, id)?.feature],
    ["feature", "area", (id) => find(state.features, id)?.area],
  ];
  for (const [kind, holder, of] of inside) {
    if (here.kind === kind && at.kind === holder && of(here.id) === at.id) return { line: `${capitalized(self)} is in it` };
    if (at.kind === kind && here.kind === holder && of(at.id) === here.id) return { line: `It's in ${self}` };
  }
  if (here.kind === "area" && at.kind === "capability" && find(state.areas, here.id)?.capabilities.includes(at.id)) return { line: `It's in ${self}` };

  /* An expected outcome: its quality, the capabilities whose level expects it, and what affects or meets it. */
  const outcomeOf = (x: PeekAt) => (x.kind === "outcome" ? find(state.outcomes, x.id) : undefined);
  const theOutcome = outcomeOf(at) ?? outcomeOf(here);
  if (theOutcome) {
    const other = outcomeOf(at) ? here : at;
    const fromOutcome = !outcomeOf(at);
    const say = (fromHere: string, fromIt: string) => ({ line: fromOutcome ? fromIt : fromHere });
    const words = (id: string) => {
      const s = find(state.capabilities, id)?.outcomes[theOutcome.outcome.id]?.standing;
      return s && s !== "not-expected" ? ` · ${OUTCOME_STANDING_WORDS[s].toLowerCase()}` : null;
    };
    if (other.kind === "quality" && other.id === theOutcome.quality.id) return say(`${capitalized(self)} expects it`, `It's of ${self}`);
    if (other.kind === "capability") {
      const w = words(other.id);
      if (w) return say(`${capitalized(self)}'s level expects it${w}`, `Its level expects ${self}${w}`);
    }
    const open =
      other.kind === "gap"
        ? find(state.gaps, other.id)
        : other.kind === "tradeoff"
          ? find(state.tradeoffs, other.id)
          : other.kind === "decision"
            ? find(state.decisions, other.id)
            : undefined;
    if (open?.affects.includes(theOutcome.outcome.id)) {
      /* Read from the gap, tradeoff or decision, naming the outcome as "it", or the other way round, naming it as the page. */
      const verb = other.kind === "gap" ? "says it isn't met" : other.kind === "tradeoff" ? "falls short of it on purpose" : "leaves it open";
      return say(`${capitalized(self)} ${verb}`, `It ${verb.replace(" it", ` ${self}`)}`);
    }
    if (
      (other.kind === "mechanism" || other.kind === "component") &&
      find(other.kind === "mechanism" ? state.mechanisms : state.components, other.id)?.meets.includes(theOutcome.outcome.id)
    )
      return say(`${capitalized(self)} meets it`, `It meets ${self}`);
  }

  /* The map's relationships, read from the page, then from what the peek shows. */
  if (isMapKind(here.kind)) {
    const r = KINDS[here.kind].relationships.find((x) => x.target === at.kind && x.of(state, here.id).includes(at.id));
    if (r) return { line: `${capitalized(self)} ${r.verb} ${pronoun(at)}${suffix()}`, note: note() };
  }
  if (isMapKind(at.kind) && at.kind !== "persona") {
    const r = KINDS[at.kind].relationships.find((x) => x.target === here.kind && x.of(state, at.id).includes(here.id));
    if (r) return { line: `It ${r.verb} ${self}${suffix()}`, note: note() };
  }

  /* A gap, tradeoff or decision and what it's on, and what waits on what. */
  const open = (x: PeekAt) =>
    x.kind === "gap"
      ? find(state.gaps, x.id)
      : x.kind === "tradeoff"
        ? find(state.tradeoffs, x.id)
        : x.kind === "decision"
          ? find(state.decisions, x.id)
          : undefined;
  const atOpen = open(at);
  const hereOpen = open(here);
  if (atOpen?.on.includes(hereRef)) return { line: `It's on ${self}` };
  if (hereOpen?.on.includes(ref)) return { line: `${capitalized(self)} is on ${pronoun(at)}` };
  if (atOpen && "affects" in atOpen && atOpen.affects.includes(hereRef))
    return { line: at.kind === "decision" ? `It holds up ${self}` : `It says ${self} isn't held yet` };
  if (hereOpen && "affects" in hereOpen && hereOpen.affects.includes(ref))
    return { line: here.kind === "decision" ? `${capitalized(self)} holds it up` : `${capitalized(self)} says it isn't held yet` };
  /* What a doc has on it, as its rail lists it, when it's on what it's on through something else, such as a capability's gaps through what it's built on. */
  const lists = (x: PeekAt) => {
    const d = peekDoc(state, x) as { gaps?: string[]; tradeoffs?: string[]; decisions?: string[] } | undefined;
    return d ? { gap: d.gaps ?? [], tradeoff: d.tradeoffs ?? [], decision: d.decisions ?? [] } : null;
  };
  const hereHas = lists(here);
  if (hereHas && (at.kind === "gap" || at.kind === "tradeoff" || at.kind === "decision") && hereHas[at.kind].includes(at.id))
    return { line: at.kind === "decision" ? `${capitalized(self)} waits on it` : `It bears on ${self}` };
  return null;
}
