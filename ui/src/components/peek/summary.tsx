// docqet:implements capability:peek-at-a-related-doc
import { OUTCOME_STANDING_WORDS } from "../standing/StandingMark";
import { ExampleList, LevelPart, MetBy } from "../rubric/RubricPeek";
import { StabilityMark } from "../stability/StabilityMark";
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import { CapabilityStability } from "../CapabilityLabel";
import { TradeoffSides } from "../TradeoffSides";
import { PersonaAvatar, PersonaTitleRole } from "../Personas";
import { InlineMarkdown, plainText } from "../markdown/Markdown";
import { GapRiskMark, VERDICT_NAMES } from "../risk/RiskScore";
import { VERDICT_COLOR } from "../risk/RiskProfile";
import { RULE_STANDING_LABELS, plural } from "../names";
import { STABILITY, STABILITY_LEVEL_IDS, levelColor } from "../stability/stability";
import { stepCount } from "../steps/Steps";
import type { TermRef } from "../../guide";
import { gapsAcross } from "../../model";
import { initiativesOf } from "../Initiatives";
import { DocLink, byName } from "../indexParts";
import { capabilitiesOn } from "../structure";
import type { PeekAt } from "../../routes";
import {
  affectedBy,
  areaCapabilities,
  decisionsById,
  entriesOf,
  entryCapabilities,
  featuresServing,
  find,
  followersOfRule,
  gapsById,
  outcomeBearing,
  outcomeDocId,
  refParts,
  type Affected,
  type CapabilityLevel,
  type Decision,
  type Doc,
  type Entry,
  type DocqetState,
  type EvidencePlace,
  type Gap,
  type Level,
  type Problem,
  type Readiness,
  type Risk,
  type RiskAcross,
  type RuleStanding,
  withinOf,
} from "../../state";
import { RELATIONSHIPS, type MapKind } from "../../pages/map/kinds";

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
  term?: TermRef;
  count: number;
  tab?: string;
  rows?: PeekRow[];
  problems?: Problem[];
  gaps?: RiskAcross<Gap>;
  decisions?: Decision[];
  steps?: Readiness;
  places?: EvidencePlace[];
  lines?: string[];
  /* What it shows, where it's none of the above, such as the rubric's examples. */
  body?: ReactNode;
  /* Always open, under a heading that doesn't fold, for what's read rather than browsed, such as the rubric's. */
  fixed?: boolean;
  /* A small mark a fixed section's heading shows after its label, such as a level's stability mark. */
  mark?: ReactNode;
};

export type Summary = {
  /* Its name as shown, which for a gap, tradeoff or decision can hold Markdown, and as plain text, for what reads it aloud. */
  name: ReactNode;
  title: string;
  picture?: ReactNode;
  /* Who it is under its name, such as a persona's job title and role. */
  role?: ReactNode;
  /* What it sits in, outermost first, such as a capability's area and feature. */
  where?: PeekAt[];
  /* What it is in a sentence, where that isn't its description, such as a decision's question. */
  description?: ReactNode;
  /* Short things it says beside its sentence, such as a quality's why. */
  facts?: PeekCell[];
  /* What it weighs, in cards under its sentence, such as a tradeoff's benefit over its drawback. */
  sides?: ReactNode;
  /* Readiness, for the kinds that have one, which the peek shows as a doc's header does; or where it stands otherwise. */
  readiness?: Readiness;
  /* Which capabilities its readiness counts, as ReadinessDetails says. */
  readinessFrom?: string;
  status?: PeekCell[];
  cards: PeekCard[];
  sections: PeekSection[];
  /* The sections open at first, until the reader opens or shuts one; else the first. */
  open?: string[];
};

/* What each kind is called, in the peek's header and in how it relates to the page. */
export const PEEK_KINDS: Record<PeekAt["kind"], { one: string; term: TermRef }> = {
  area: { one: "Area", term: "area" },
  feature: { one: "Feature", term: "feature" },
  capability: { one: "Capability", term: "capability" },
  concept: { one: "Concept", term: "concept" },
  entry: { one: "Entry", term: "entry" },
  persona: { one: "Persona", term: "persona" },
  problem: { one: "Problem", term: "problem" },
  initiative: { one: "Initiative", term: "initiative" },
  mechanism: { one: "Mechanism", term: "mechanism" },
  component: { one: "Component", term: "component" },
  rule: { one: "Rule", term: "rule" },
  gap: { one: "Gap", term: "gap" },
  decision: { one: "Open decision", term: "decision" },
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
    case "entry":
      return state.entries;
    case "persona":
      return state.personas;
    case "problem":
      return state.problems;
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

/* How something stands on a rule it follows, in a word, a warning where it doesn't hold. */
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

function Warn({ children }: { children: ReactNode }) {
  return (
    <Box component="span" sx={[quietSx, { color: "warning.main" }]}>
      {children}
    </Box>
  );
}

/*
 * A gap's or decision's risk: its score and bars, whose popover works it
 * out, and its verdict, the same wherever it shows. When nothing it's on is
 * started, it says so, since it counts toward no exposure yet.
 */
function RiskCell({ risk }: { risk: Risk }) {
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
      <GapRiskMark risk={risk} />
      <Box component="span" sx={{ fontSize: 12.5, fontWeight: 600, color: VERDICT_COLOR[risk.verdict] }}>
        {VERDICT_NAMES[risk.verdict].name}
      </Box>
      {risk.started ? null : (
        <Box component="span" sx={{ fontSize: 12.5, color: "text.disabled" }}>
          Nothing it&rsquo;s on is started
        </Box>
      )}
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

/* The rules something follows, those it doesn't hold first, each with how it stands on it. */
const ruleRows = (state: DocqetState, ids: string[], standings: Record<string, RuleStanding>): PeekRow[] =>
  ats(state, "rule", ids)
    .sort((a, b) => Number(standings[b.id] === "gap") - Number(standings[a.id] === "gap"))
    .map((at) => ({ at, after: <StandingText standing={standings[at.id]} /> }));

/* Entries, by name. */
const entryRows = (entries: Entry[]): PeekRow[] => [...entries].sort(byName).map((e) => ({ at: { kind: "entry", id: e.id } }));

/* Problems, least solved first. */
const problemsRanked = (state: DocqetState, ids: string[]) => ids.flatMap((id) => find(state.problems, id) ?? []).sort(byReadiness);

/* Open decisions, riskiest first, those not rated last. */
const decisionsRanked = (decisions: Decision[]) => [...decisions].sort((a, b) => (b.risk?.score ?? -1) - (a.risk?.score ?? -1));

/* ——— Sections every kind shares ——— */

const gapsSection = (gaps: RiskAcross<Gap>, tab?: string): PeekSection => ({ id: "gaps", label: "Gaps", term: "gap", count: gaps.items.length, gaps, tab });
const decisionsSection = (decisions: Decision[], tab?: string): PeekSection => ({
  id: "decisions",
  label: "Open decisions",
  term: "decision",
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
const rowsSection = (id: string, label: string, term: TermRef | undefined, items: PeekRow[], tab?: string): PeekSection => ({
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

/* How many of some things hold to what they follow, of how many, as "3 / 4". */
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
      const name = p.name;
      return {
        name,
        title: name,
        role: p.title || p.role ? <PersonaTitleRole persona={p} /> : null,
        picture: <PersonaAvatar persona={p} size={40} />,
        readiness: p.readiness,
        readinessFrom: `${name} uses`,
        cards: [
          { label: "Problems", value: problems.length, section: "problems" },
          { label: "Features used", value: ats(state, "feature", p.features).length, section: "features" },
          { label: "Capabilities used", value: capabilities.length, section: "capabilities" },
        ],
        sections: [
          { id: "problems", label: "Problems", term: "problem", count: problems.length, problems, tab: "problems" },
          rowsSection("features", "Features they use", "uses", featureRows(state, p.features), "capabilities"),
          rowsSection("capabilities", "Capabilities they use", "uses", capabilityRows(state, p.capabilities), "capabilities"),
          rowsSection("serving", "Features that serve them", "serves", featureRows(state, featuresServing(state, p)), "problems"),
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
      return {
        ...base,
        readiness: p.readiness,
        readinessFrom: "that solve it, whoever uses them",
        cards: [
          { label: "Personas who have it", value: ats(state, "persona", p.personas).length, section: "personas" },
          { label: "Features solving it", value: ats(state, "feature", features).length, section: "features" },
          { label: "Capabilities", value: ats(state, "capability", p.capabilities).length, section: "capabilities" },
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
          gapsSection(p.readiness.gaps, "gaps"),
          decisionsSection(decisionsById(state, p.decisions), "decisions"),
          stepsSection(p.readiness),
        ],
      };
    }
    case "initiative": {
      const i = find(state.initiatives, at.id)!;
      const capabilities = i.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
      return {
        ...base,
        readiness: i.readiness,
        readinessFrom: "that are part of it",
        cards: [
          { label: "Personas it's for", value: ats(state, "persona", i.personas).length, section: "personas" },
          { label: "Features", value: ats(state, "feature", i.features).length, section: "features" },
          { label: "Capabilities", value: capabilities.length, section: "capabilities" },
        ],
        sections: [
          rowsSection("capabilities", "Capabilities", "capability", capabilityRows(state, i.capabilities), "capabilities"),
          rowsSection("features", "Features", "feature", featureRows(state, i.features), "capabilities"),
          rowsSection("entries", "Entries", "entry", entryRows(entriesOf(state, capabilities)), "entries"),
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
      const users = [...new Set(capabilities.flatMap((c) => c.usedBy))];
      return {
        ...base,
        readiness: a.readiness,
        readinessFrom: "in its features",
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
          rowsSection("usedBy", "Used by", "uses", personaRows(state, users)),
          rowsSection("personas", "Personas served", "serves", personaRows(state, personas)),
        ],
      };
    }
    case "feature": {
      const f = find(state.features, at.id)!;
      const capabilities = f.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
      const problems = f.solves.map((s) => s.problem);
      const personas = [...new Set(capabilities.flatMap((c) => c.personas))];
      const users = [...new Set(capabilities.flatMap((c) => c.usedBy))];
      return {
        ...base,
        where: ats(state, "area", [f.area]),
        readiness: f.readiness,
        readinessFrom: "in it",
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
          rowsSection("entries", "Entries", "entry", entryRows(entriesOf(state, capabilities))),
          gapsSection(f.readiness.gaps, "gaps"),
          decisionsSection(decisionsById(state, f.decisions), "decisions"),
          tradeoffsSection(state, f.tradeoffs, "tradeoffs"),
          stepsSection(f.readiness),
          rowsSection("usedBy", "Used by", "uses", personaRows(state, users)),
          rowsSection("personas", "Personas served", "serves", personaRows(state, personas)),
        ],
      };
    }
    case "capability": {
      const c = find(state.capabilities, at.id)!;
      const feature = c.feature ? find(state.features, c.feature) : undefined;
      const follows = ruleRows(state, c.rules, c.ruleStandings);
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
              c.ruleStandings,
              follows.map((f) => f.at.id),
            ),
            section: "rules",
          },
        ],
        sections: [
          rowsSection("rules", "Follows", "rule", follows, "rules"),
          rowsSection("entries", "Entries", "entry", entryRows(entriesOf(state, [c]))),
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
          rowsSection("usedBy", "Used by", "uses", personaRows(state, c.usedBy)),
          rowsSection("personas", "Serves", "serves", personaRows(state, c.personas)),
        ],
      };
    }
    case "rule": {
      const r = find(state.rules, at.id)!;
      const followers = refsOf(state, followersOfRule(r));
      const refs = followers.map((f) => `${f.kind}:${f.id}`);
      const built = followers.filter((f) => f.kind === "mechanism" || f.kind === "component");
      const standingOn = (f: PeekAt) => r.standings[`${f.kind}:${f.id}`];
      const gaps = gapsAcross(gapsById(state, r.gaps));
      return {
        ...base,
        facts: [{ label: "Kind", value: side(r.kind) }, ...(r.source ? [{ label: "Comes from", value: <InlineMarkdown text={r.source} /> }] : [])],
        status: [
          { label: "Held by", value: held(r.standings, refs) },
          { label: "With evidence", value: refs.filter((ref) => r.standings[ref] === "evidence").length },
          { label: "In the code", value: placesText(r.evidence.implements.length + r.evidence.verifies.length) },
        ],
        cards: [
          { label: "Followed by", value: followers.length, section: "followers" },
          { label: "Gaps", value: gaps.items.length, section: "gaps" },
          { label: "Concepts", value: ats(state, "concept", r.concepts).length, section: "concepts" },
        ],
        sections: [
          rowsSection(
            "features",
            "Features that keep to it",
            "feature",
            ats(state, "feature", r.features)
              .sort((a, b) => Number(standingOn(b) === "gap") - Number(standingOn(a) === "gap"))
              .map((at) => ({ at, after: <StandingText standing={standingOn(at)} /> })),
            "features",
          ),
          r.kind === "product"
            ? rowsSection(
                "followers",
                "Followed by",
                "capability",
                capabilityRows(
                  state,
                  r.capabilities,
                  (id) => <StandingText standing={r.standings[`capability:${id}`]} />,
                  (id) => r.standings[`capability:${id}`] === "gap",
                ),
                "capabilities",
              )
            : rowsSection(
                "followers",
                "Followed by",
                undefined,
                built
                  .sort((a, b) => Number(standingOn(b) === "gap") - Number(standingOn(a) === "gap"))
                  .map((at) => ({ at, after: <StandingText standing={standingOn(at)} /> })),
                built.some((f) => f.kind === "mechanism") ? "mechanisms" : "components",
              ),
          gapsSection(gaps, "gaps"),
          rowsSection("concepts", "Concepts", "concept", rows(ats(state, "concept", r.concepts))),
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
          rowsSection("entries", "Entries", "entry", entryRows(c.entries.flatMap((id) => find(state.entries, id) ?? [])), "entries"),
          gapsSection(gaps, "rules"),
        ],
      };
    }
    case "entry": {
      const e = find(state.entries, at.id)!;
      const capabilities = entryCapabilities(state, e);
      const parts = e.parts.flatMap((id) => find(state.entries, id) ?? []);
      const initiatives = ats(state, "initiative", initiativesOf(state, capabilities));
      const kind = e.is ? find(state.concepts, e.is) : undefined;
      return {
        ...base,
        where: withinOf(state.entries, e.id).map((x): PeekAt => ({ kind: "entry", id: x.id })),
        facts: kind ? [{ label: "What it is", value: <DocLink kind="concept" id={kind.id} name={kind.name} /> }] : undefined,
        cards: [
          { label: "Capabilities", value: capabilities.length, section: "capabilities" },
          { label: "Entries within it", value: parts.length, section: "parts" },
          { label: "Initiatives", value: initiatives.length, section: "initiatives" },
        ],
        sections: [
          rowsSection(
            "capabilities",
            "Used by",
            "capability",
            capabilityRows(
              state,
              capabilities.map((c) => c.id),
            ),
            "capabilities",
          ),
          rowsSection("parts", "Entries within it", "entry", entryRows(parts), "parts"),
          rowsSection("initiatives", "Initiatives", "initiative", rows(initiatives)),
        ],
      };
    }
    case "component":
    case "mechanism": {
      const t = find(at.kind === "component" ? state.components : state.mechanisms, at.id)!;
      const evidence = t.evidence.implements.length + t.evidence.verifies.length;
      const capabilities = ats(state, "capability", t.capabilities);
      const rules = ruleRows(state, t.rules, t.ruleStandings);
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
          at.kind === "component" ? { label: "Parts", value: parts.length, section: "parts" } : { label: "Rules", value: rules.length, section: "rules" },
        ],
        sections: [
          gapsSection(t.risk, "open"),
          rowsSection("capabilities", "Serves", "capability", capabilityRows(state, t.capabilities)),
          tradeoffsSection(state, t.tradeoffs, "tradeoffs"),
          decisionsSection(decisionsById(state, t.decisions), "open"),
          rowsSection("parts", "Parts", "component", rows(parts)),
          rowsSection("rules", "Follows", "rule", rules, "rules"),
        ],
      };
    }
    case "gap": {
      const g = find(state.gaps, at.id)!;
      const rules = g.affected.flatMap((a) => (a.kind === "rule" ? [a.rule.id] : []));
      const short = rows(ats(state, "rule", rules));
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
          { label: "In the code", value: g.places.length, section: "code" },
        ],
        sections: [
          rowsSection("on", "On", undefined, onRows(state, on)),
          { id: "short", label: "Falls short of", count: short.length + outcomes.length, rows: [...short, ...outcomes] },
          placesSection(g.places, "code"),
        ],
      };
    }
    case "decision": {
      const d = find(state.decisions, at.id)!;
      const outcomes = outcomeRows(affectedBy(state, d));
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
        ],
        cards: [
          { label: "On", value: on.length, section: "on" },
          { label: "Leaves open", value: outcomes.length, section: "outcomes" },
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
          rowsSection("outcomes", "Leaves open", "outcome", outcomes),
        ],
      };
    }
    case "outcome": {
      /*
       * Informational: what it expects, as its description, of which
       * capabilities, how meeting it might look and what may be
       * overengineering, in the open, then what meets it. The outcome worked
       * out from the rules a capability follows says so in
       * place of how it might look and what meets it, since nothing names it.
       */
      const o = find(state.outcomes, at.id)!;
      const { outcome } = o;
      const follows = outcome.from === "follows";
      const b = outcomeBearing(state, outcome);
      const from = STABILITY[outcome.level].name;
      const rubric = state.rubric;
      return {
        ...base,
        where: [{ kind: "quality", id: o.quality.id }],
        facts: [
          {
            label: "Expected of",
            value: outcome.until
              ? `Every capability from ${from} through ${STABILITY[outcome.until].name}, then a later level replaces it.`
              : `Every capability at ${from} or above.`,
          },
          ...(follows
            ? [
                {
                  label: "Where it comes from",
                  value: "Worked out from the rules a capability follows: a gap affecting one leaves it unmet. Nothing names it.",
                },
              ]
            : []),
        ],
        cards: [],
        sections: [
          ...(rubric && outcome.implementation.length && !follows
            ? [
                {
                  id: "looks",
                  label: "How it might look",
                  count: outcome.implementation.length,
                  fixed: true,
                  body: <ExampleList examples={outcome.implementation} tone="idea" rubric={rubric} />,
                },
              ]
            : []),
          ...(rubric && outcome.overengineering.length
            ? [
                {
                  id: "overengineering",
                  label: `Overengineering at ${from}`,
                  count: outcome.overengineering.length,
                  fixed: true,
                  body: <ExampleList examples={outcome.overengineering} tone="warning" rubric={rubric} />,
                },
              ]
            : []),
          ...(b.metBy.length && !follows ? [{ id: "met-by", label: "Met by", count: b.metBy.length, body: <MetBy bearing={b} /> }] : []),
        ],
      };
    }
    case "quality": {
      /* Informational: the question it answers, why it matters, then what each level asks of it, all in the open. */
      const q = find(state.qualities, at.id)!;
      const rubric = state.rubric;
      return {
        ...base,
        description: q.quality.question,
        facts: [{ label: "Why it matters", value: q.quality.why }],
        cards: [],
        sections: rubric
          ? q.quality.levels.map((entry) => ({
              id: entry.level,
              label: STABILITY[entry.level].name,
              mark: <StabilityMark level={entry.level} size="short" />,
              count: entry.outcomes.length,
              fixed: true,
              body: <LevelPart entry={entry} rubric={rubric} />,
            }))
          : [],
      };
    }
    case "tradeoff": {
      const t = find(state.tradeoffs, at.id)!;
      const on = refsOf(state, t.on);
      const outcomes = outcomeRows(t.affected);
      return {
        ...base,
        title: plainText(t.name),
        sides: <TradeoffSides tradeoff={t} stacked />,
        status: [
          { label: "Side", value: side(t.kind) },
          { label: "In the code", value: placesText(t.places.length) },
        ],
        cards: [
          { label: "On", value: on.length, section: "on" },
          { label: "In the code", value: t.places.length, section: "code" },
        ],
        sections: [
          rowsSection("on", "On", undefined, onRows(state, on)),
          rowsSection("outcomes", "Falls short of on purpose", "outcome", outcomes),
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

const mapKinds = Object.keys(RELATIONSHIPS) as MapKind[];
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
  /* With a rule at one end, how what follows it, at the other, stands on it. */
  const suffix = () => {
    const [rule, follower] = here.kind === "rule" ? [here, at] : [at, here];
    const s = rule.kind === "rule" ? find(state.rules, rule.id)?.standings[`${follower.kind}:${follower.id}`] : undefined;
    return s ? ` · ${RULE_STANDING_LABELS[s].toLowerCase()}` : "";
  };
  /* How a feature solves a problem, as it says. */
  const how = (feature: string, problem: string) => find(state.features, feature)?.solves.find((s) => s.problem === problem)?.how ?? undefined;
  const note = (): string | undefined => {
    if (here.kind === "feature" && at.kind === "problem") return how(here.id, at.id);
    if (here.kind === "problem" && at.kind === "feature") return how(at.id, here.id);
    return undefined;
  };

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
    /* A gap leaves the outcome worked out from what capabilities follow unmet through a rule it says doesn't hold, without naming it. */
    if (other.kind === "gap" && find(state.gaps, other.id)?.unmet.some((u) => u.outcome.id === theOutcome.outcome.id && u.through.length))
      return say(`${capitalized(self)} leaves it unmet, through a rule it says doesn't hold`, `It leaves ${self} unmet, through a rule it says doesn't hold`);
    if (
      (other.kind === "mechanism" || other.kind === "component") &&
      find(other.kind === "mechanism" ? state.mechanisms : state.components, other.id)?.meets.includes(theOutcome.outcome.id)
    )
      return say(`${capitalized(self)} meets it`, `It meets ${self}`);
  }

  /* The map's relationships, read from the page, then from what the peek shows. */
  if (isMapKind(here.kind)) {
    const r = RELATIONSHIPS[here.kind].find((x) => x.target === at.kind && x.of(state, here.id).includes(at.id));
    if (r) return { line: `${capitalized(self)} ${r.verb} ${pronoun(at)}${suffix()}`, note: note() };
  }
  if (isMapKind(at.kind) && at.kind !== "persona") {
    const r = RELATIONSHIPS[at.kind].find((x) => x.target === here.kind && x.of(state, at.id).includes(here.id));
    if (r) return { line: `It ${r.verb} ${self}${suffix()}`, note: note() };
  }

  /* A gap, tradeoff or decision and what it's on, and the rules a gap affects: what any of them affects of the rubric is above. */
  const open = (x: PeekAt) =>
    x.kind === "gap"
      ? find(state.gaps, x.id)
      : x.kind === "tradeoff"
        ? find(state.tradeoffs, x.id)
        : x.kind === "decision"
          ? find(state.decisions, x.id)
          : undefined;
  const openAt = open(at);
  const openHere = open(here);
  if (openAt?.on.includes(hereRef)) return { line: `It's on ${self}` };
  if (openHere?.on.includes(ref)) return { line: `${capitalized(self)} is on ${pronoun(at)}` };
  if (openAt && "affects" in openAt && openAt.affects.includes(hereRef)) return { line: `It says ${self} isn't held yet` };
  if (openHere && "affects" in openHere && openHere.affects.includes(ref)) return { line: `${capitalized(self)} says it isn't held yet` };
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
