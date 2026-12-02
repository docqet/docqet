// docqet:implements capability:peek-at-a-related-doc
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import { Maturity } from "../maturity/Maturity";
import { PersonaAvatar, personaNameAndRole } from "../Personas";
import { InlineMarkdown, plainText } from "../markdown/Markdown";
import { RiskBars, VERDICT_NAMES } from "../risk/RiskScore";
import { VERDICT_COLOR } from "../risk/RiskProfile";
import { IMPACT_NAMES, LIKELIHOOD_NAMES, REACH_NAMES } from "../risk/ImpactBadge";
import { RULE_STANDING_LABELS, plural } from "../names";
import { stepCount } from "../steps/Steps";
import type { TermId } from "../term/terms";
import { gapsAcross } from "../../model";
import type { PeekAt } from "../../routes";
import {
  areaCapabilities,
  find,
  refParts,
  gapsById,
  riskScore,
  type Doc,
  type DocqetState,
  type Gap,
  type Problem,
  type Readiness,
  type Risk,
  type RiskAcross,
  type RuleStanding,
} from "../../state";
import { KINDS, type MapKind } from "../../pages/map/kinds";

/*
 * What the peek says about each kind of doc, so whoever is reading one page
 * can see what something else is, how it relates to the page, and where it
 * stands, without leaving. The same shape for every kind: its name and where
 * it sits, where it stands, its sentence, a few figures and facts, what it's
 * related to that says most about it, and what's next or at risk. Its page
 * has the rest.
 */

/* A figure: what it counts, how many, and the tab of its page that lists them, if one does. */
export type PeekFigure = { label: string; value: ReactNode; tab?: string };

/* One of where it stands, for a kind without readiness, such as a gap's risk or how many keep to a rule. */
export type PeekCell = { label: string; value: ReactNode };

/* What it's related to, of one kind, each a doc the peek leads on to. */
export type PeekList = { label: string; term?: TermId; items: PeekAt[]; tab?: string };

export type Summary = {
  /* Its name as shown, which for a gap, tradeoff or decision can hold Markdown, and as plain text, for what reads it aloud. */
  name: ReactNode;
  title: string;
  picture?: ReactNode;
  role?: string | null;
  /* What it sits in, outermost first, such as a capability's area and feature. */
  where?: PeekAt[];
  /* Readiness, and the maturity, as `mark` draws it, and exposure beside it, for the kinds that have them. */
  readiness?: Readiness;
  mark?: ReactNode;
  /* Where it stands otherwise, for a kind without readiness. */
  standing?: PeekCell[];
  /* What it is in a sentence, where that isn't its description, such as a decision's question. */
  description?: ReactNode;
  figures: PeekFigure[];
  /* Short things it says, such as where a constraint comes from or a tradeoff's benefit and drawback. */
  facts?: PeekCell[];
  lists?: PeekList[];
  /* A persona's problems: why what serves them is built. */
  problems?: Problem[];
  /* The riskiest of the gaps that bear on it, for a kind with no steps, and the tab that lists them all. */
  risk?: { across: RiskAcross<Gap>; tab: string };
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
  }
}

export const peekDoc = (state: DocqetState, at: PeekAt): Doc | undefined => find(docsOf(state, at.kind), at.id);

/* What's at the other end, as docs to peek at, those showing only, each once. */
const ats = (state: DocqetState, kind: PeekAt["kind"], ids: (string | null | undefined)[]): PeekAt[] =>
  [...new Set(ids.filter((id): id is string => !!id))].flatMap((id) => (find(docsOf(state, kind), id) ? [{ kind, id }] : []));

/* The docs a gap, tradeoff or decision is on, as docs to peek at. */
const onOf = (state: DocqetState, on: string[]): PeekAt[] =>
  on.flatMap((ref) => {
    const { type, id } = refParts(ref);
    return type in PEEK_KINDS ? ats(state, type as PeekAt["kind"], [id]) : [];
  });

/* How many of some capabilities hold to what they follow, of how many, as "3 / 4", from each one's standing on it. */
function held(standings: Record<string, RuleStanding>, ids: string[]): string {
  return ids.length ? `${ids.filter((id) => standings[id] !== "gap").length} / ${ids.length}` : "0";
}

/* A risk score in its verdict's color, with its bars, as a gap's page heads it. */
function RiskValue({ score, verdict }: Pick<Risk, "score" | "verdict">) {
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, fontVariantNumeric: "tabular-nums", color: VERDICT_COLOR[verdict] }}>
      <RiskBars verdict={verdict} size="small" />
      {riskScore(score)}
      <Box component="span" sx={{ fontSize: 12.5, fontWeight: 600 }}>
        {VERDICT_NAMES[verdict].name}
      </Box>
    </Box>
  );
}

/* What a gap's or rated decision's risk is rated on, in a line. */
const rated = (r: Pick<Risk, "impact" | "likelihood" | "reach">) =>
  `${IMPACT_NAMES[r.impact].name} · ${LIKELIHOOD_NAMES[r.likelihood].name} · reaches ${REACH_NAMES[r.reach].name.toLowerCase()}`;

const placesText = (n: number) => (n ? plural(n, "place", "places") : "Not marked");

/* What the peek says about a doc, or null when it isn't showing. */
export function summarize(state: DocqetState, at: PeekAt): Summary | null {
  const doc = peekDoc(state, at);
  if (!doc) return null;
  const base = { name: doc.name, title: doc.name };
  switch (at.kind) {
    case "capability": {
      const c = find(state.capabilities, at.id)!;
      const feature = c.feature ? find(state.features, c.feature) : undefined;
      const follows = [...c.rules.filter((id) => find(state.rules, id)), ...c.constraints.filter((id) => find(state.constraints, id))];
      return {
        ...base,
        where: [...ats(state, "area", [feature?.area]), ...ats(state, "feature", [c.feature])],
        readiness: c.readiness,
        figures: [
          { label: "Steps", value: stepCount(c.readiness), tab: "steps" },
          { label: "Rules held", value: held({ ...c.ruleStandings, ...c.constraintStandings }, follows), tab: "rules" },
          { label: "Personas served", value: ats(state, "persona", c.personas).length, tab: "about" },
        ],
      };
    }
    case "feature": {
      const f = find(state.features, at.id)!;
      const capabilities = f.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
      return {
        ...base,
        where: ats(state, "area", [f.area]),
        readiness: f.readiness,
        mark: <Maturity value={f.maturity} of="none of its capabilities has a level" spread={capabilities.map((c) => c.stability)} />,
        figures: [
          { label: "Capabilities", value: capabilities.length, tab: "capabilities" },
          {
            label: "Problems solved",
            value: ats(
              state,
              "problem",
              f.solves.map((s) => s.problem),
            ).length,
            tab: "about",
          },
          { label: "Personas served", value: new Set(capabilities.flatMap((c) => c.personas)).size, tab: "about" },
        ],
      };
    }
    case "area": {
      const d = find(state.areas, at.id)!;
      const capabilities = areaCapabilities(state, d);
      return {
        ...base,
        readiness: d.readiness,
        mark: (
          <Maturity
            value={d.maturity}
            subject="area"
            of="none of its features has a level"
            count={d.features.length}
            spread={d.features.map((id) => find(state.features, id)?.band ?? null)}
          />
        ),
        figures: [
          { label: "Features", value: d.features.length, tab: "features" },
          { label: "Capabilities", value: capabilities.length, tab: "features" },
          { label: "Personas served", value: new Set(capabilities.flatMap((c) => c.personas)).size },
        ],
      };
    }
    case "persona": {
      const p = find(state.personas, at.id)!;
      const capabilities = p.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
      const problems = p.problems.flatMap((id) => find(state.problems, id) ?? []);
      const { name, role } = personaNameAndRole(p);
      return {
        name,
        title: name,
        role,
        picture: <PersonaAvatar persona={p} size={40} />,
        problems,
        readiness: p.readiness,
        mark: <Maturity value={p.maturity} subject="persona" of="nothing that serves them has a level" spread={capabilities.map((c) => c.stability)} />,
        figures: [
          { label: "Problems", value: problems.length, tab: "problems" },
          { label: "Capabilities", value: capabilities.length, tab: "serves" },
          { label: "Features", value: p.features.length, tab: "serves" },
        ],
      };
    }
    case "problem": {
      const p = find(state.problems, at.id)!;
      const capabilities = p.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
      const unaddressed = p.constraints.filter((c) => c.unaddressed).map((c) => c.constraint);
      return {
        ...base,
        readiness: p.readiness,
        mark: <Maturity value={p.maturity} subject="problem" of="nothing that solves it has a level" spread={capabilities.map((c) => c.stability)} />,
        figures: [
          { label: "Personas who have it", value: ats(state, "persona", p.personas).length, tab: "about" },
          {
            label: "Features solving it",
            value: ats(
              state,
              "feature",
              p.features.map((f) => f.feature),
            ).length,
            tab: "solves",
          },
          { label: "Capabilities", value: capabilities.length, tab: "solves" },
        ],
        lists: [
          { label: "Who has it", term: "persona", items: ats(state, "persona", p.personas) },
          {
            label: "Solved by",
            term: "feature",
            items: ats(
              state,
              "feature",
              p.features.map((f) => f.feature),
            ),
            tab: "solves",
          },
          { label: "Nothing keeps to", term: "constraint", items: ats(state, "constraint", unaddressed) },
        ],
      };
    }
    case "constraint": {
      const c = find(state.constraints, at.id)!;
      const capabilities = c.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
      const followers = c.followers.filter((id) => find(state.capabilities, id));
      return {
        ...base,
        description: c.description ? undefined : c.why ? <InlineMarkdown text={c.why} /> : undefined,
        readiness: c.readiness,
        mark: <Maturity value={c.maturity} subject="constraint" of="nothing it bears on has a level" spread={capabilities.map((x) => x.stability)} />,
        figures: [
          { label: "Held by", value: held(c.standings, followers), tab: "followers" },
          { label: "Respected by", value: c.respectedBy.length, tab: "respects" },
          { label: "Gaps", value: gapsById(state, c.gaps).length, tab: "followers" },
        ],
        facts: c.source ? [{ label: "Comes from", value: <InlineMarkdown text={c.source} /> }] : undefined,
        lists: [{ label: "Problems subject to it", term: "problem", items: ats(state, "problem", c.problems) }],
      };
    }
    case "initiative": {
      const i = find(state.initiatives, at.id)!;
      const capabilities = i.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
      return {
        ...base,
        readiness: i.readiness,
        mark: <Maturity value={i.maturity} subject="initiative" of="none of its capabilities has a level" spread={capabilities.map((c) => c.stability)} />,
        figures: [
          { label: "Personas it's for", value: ats(state, "persona", i.personas).length, tab: "about" },
          { label: "Features", value: ats(state, "feature", i.features).length, tab: "capabilities" },
          { label: "Capabilities", value: capabilities.length, tab: "capabilities" },
        ],
        lists: [{ label: "For", term: "persona", items: ats(state, "persona", i.personas) }],
      };
    }
    case "rule": {
      const r = find(state.rules, at.id)!;
      const followers = r.capabilities.filter((id) => find(state.capabilities, id));
      const gaps = gapsById(state, r.gaps);
      return {
        ...base,
        standing: [
          { label: "Held by", value: held(r.standings, followers) },
          { label: "With evidence", value: followers.filter((id) => r.standings[id] === "evidence").length },
          { label: "In the code", value: placesText(r.evidence.implements.length + r.evidence.verifies.length) },
        ],
        figures: [],
        lists: [
          {
            label: "Not held by",
            term: "capability",
            items: ats(
              state,
              "capability",
              followers.filter((id) => r.standings[id] === "gap"),
            ),
            tab: "followers",
          },
          { label: "Uses", term: "concept", items: ats(state, "concept", r.concepts) },
          { label: "Respects", term: "constraint", items: ats(state, "constraint", r.respects) },
        ],
        risk: gaps.length ? { across: gapsAcross(gaps), tab: "followers" } : undefined,
      };
    }
    case "concept": {
      const c = find(state.concepts, at.id)!;
      const rules = c.rules.flatMap((id) => find(state.rules, id) ?? []);
      /* A concept has no gaps of its own: those it shows say a rule about it doesn't hold yet. */
      const gaps = [...new Map(rules.flatMap((r) => gapsById(state, r.gaps)).map((g) => [g.id, g])).values()];
      const confused = c.confusedWith ?? [];
      return {
        ...base,
        figures: [
          { label: "Capabilities", value: ats(state, "capability", c.capabilities).length, tab: "used" },
          { label: "Rules", value: rules.length, tab: "rules" },
          { label: "Rules not held", value: rules.filter((r) => r.gaps.length).length, tab: "rules" },
        ],
        facts: confused.length
          ? [
              {
                label: "Not to be confused with",
                value: confused.map((x) => (x.concept ? (find(state.concepts, x.concept)?.name ?? x.concept) : x.term)).join(", "),
              },
            ]
          : undefined,
        risk: gaps.length ? { across: gapsAcross(gaps), tab: "rules" } : undefined,
      };
    }
    case "component":
    case "mechanism": {
      const t = find(at.kind === "component" ? state.components : state.mechanisms, at.id)!;
      const evidence = t.evidence.implements.length + t.evidence.verifies.length;
      return {
        ...base,
        where: at.kind === "component" ? ats(state, "component", [t.within]) : undefined,
        standing: [
          { label: "Serves", value: plural(ats(state, "capability", t.capabilities).length, "capability", "capabilities") },
          at.kind === "component"
            ? { label: "Parts", value: ats(state, "component", t.parts).length }
            : { label: "Applies to", value: t.applies === "product" ? "The product" : "Its project" },
          { label: "In the code", value: placesText(evidence) },
        ],
        figures: [],
        lists: [
          ...(at.kind === "component" ? [{ label: "Parts", term: "component" as TermId, items: ats(state, "component", t.parts) }] : []),
          { label: "Respects", term: "constraint", items: ats(state, "constraint", t.respects) },
        ],
        risk: t.risk.items.length ? { across: t.risk, tab: "open" } : undefined,
      };
    }
    case "gap": {
      const g = find(state.gaps, at.id)!;
      const rules = g.affected.flatMap((a) => (a.kind === "rule" ? [a.rule.id] : []));
      const constraints = g.affected.flatMap((a) => (a.kind === "constraint" ? [a.constraint.id] : []));
      return {
        ...base,
        title: plainText(g.name),
        standing: [
          { label: "Risk", value: <RiskValue score={g.risk.score} verdict={g.risk.verdict} /> },
          { label: "Waits on", value: plural(g.decisions.length, "decision", "decisions") },
          { label: "In the code", value: placesText(g.places.length) },
        ],
        figures: [],
        facts: [
          {
            label: "Side",
            value: g.kind === "technical" ? "Technical: only someone working on the code would notice" : "Product: people using it would notice",
          },
          { label: "Rated", value: rated(g) },
        ],
        lists: [
          { label: "On", items: onOf(state, g.on) },
          { label: "Doesn't hold to", term: "rule", items: [...ats(state, "rule", rules), ...ats(state, "constraint", constraints)] },
          {
            label: "Waits on",
            term: "open-decision",
            items: ats(
              state,
              "decision",
              g.decisions.map((d) => d.id),
            ),
          },
        ],
      };
    }
    case "tradeoff": {
      const t = find(state.tradeoffs, at.id)!;
      return {
        ...base,
        title: plainText(t.name),
        standing: [
          { label: "Side", value: t.kind === "technical" ? "Technical" : "Product" },
          { label: "Waits on", value: plural(t.decisions.length, "decision", "decisions") },
          { label: "In the code", value: placesText(t.places.length) },
        ],
        figures: [],
        facts: [
          ...(t.benefit ? [{ label: "Benefit", value: <InlineMarkdown text={t.benefit} /> }] : []),
          { label: "Drawback", value: <InlineMarkdown text={t.drawback} /> },
        ],
        lists: [
          { label: "On", items: onOf(state, t.on) },
          {
            label: "Waits on",
            term: "open-decision",
            items: ats(
              state,
              "decision",
              t.decisions.map((d) => d.id),
            ),
          },
        ],
      };
    }
    case "decision": {
      const d = find(state.decisions, at.id)!;
      const affected = (type: "gap" | "tradeoff") => d.affects.filter((ref) => ref.startsWith(`${type}:`)).map((ref) => refParts(ref).id);
      const holds = [...ats(state, "gap", affected("gap")), ...ats(state, "tradeoff", affected("tradeoff"))];
      return {
        ...base,
        title: plainText(d.name),
        description: <InlineMarkdown text={d.question} />,
        standing: [
          {
            label: "Risk",
            value: d.risk ? (
              <RiskValue score={d.risk.score} verdict={d.risk.verdict} />
            ) : (
              <Box component="span" sx={{ color: "text.disabled" }}>
                Not rated
              </Box>
            ),
          },
          { label: "Side", value: d.kind === "technical" ? "Technical" : "Product" },
          { label: "Holds up", value: holds.length },
        ],
        figures: [],
        facts:
          d.impact && d.likelihood && d.reach ? [{ label: "Rated", value: rated({ impact: d.impact, likelihood: d.likelihood, reach: d.reach }) }] : undefined,
        lists: [
          { label: "On", items: onOf(state, d.on) },
          { label: "Holds up", term: "gap", items: holds },
        ],
      };
    }
  }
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
 * How the doc the peek shows, `at`, relates to the page's, `here`, read from
 * the page, such as "This capability follows it · not held yet", or null
 * when they aren't related directly, as when the peek has moved on from what
 * the page named.
 */
export function relationTo(state: DocqetState, here: PeekAt, at: PeekAt): Relation | null {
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
    if (here.kind === kind && at.kind === holder && of(here.id) === at.id) return { line: `${capitalized(thisOne(here))} is in it` };
    if (at.kind === kind && here.kind === holder && of(at.id) === here.id) return { line: `It's in ${thisOne(here)}` };
  }
  if (here.kind === "area" && at.kind === "capability" && find(state.areas, here.id)?.capabilities.includes(at.id)) return { line: `It's in ${thisOne(here)}` };

  /* The map's relationships, read from the page, then from what the peek shows. */
  if (isMapKind(here.kind)) {
    const r = KINDS[here.kind].relationships.find((x) => x.target === at.kind && x.of(state, here.id).includes(at.id));
    if (r) return { line: `${capitalized(thisOne(here))} ${r.verb} ${pronoun(at)}${suffix()}`, note: note() };
  }
  if (isMapKind(at.kind) && at.kind !== "persona") {
    const r = KINDS[at.kind].relationships.find((x) => x.target === here.kind && x.of(state, at.id).includes(here.id));
    if (r) return { line: `It ${r.verb} ${thisOne(here)}${suffix()}`, note: note() };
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
  if (atOpen?.on.includes(hereRef)) return { line: `It's on ${thisOne(here)}` };
  if (hereOpen?.on.includes(ref)) return { line: `${capitalized(thisOne(here))} is on ${pronoun(at)}` };
  if (atOpen && "affects" in atOpen && atOpen.affects.includes(hereRef))
    return { line: at.kind === "decision" ? `It holds up ${thisOne(here)}` : `It says ${thisOne(here)} isn't held yet` };
  if (hereOpen && "affects" in hereOpen && hereOpen.affects.includes(ref))
    return { line: here.kind === "decision" ? `${capitalized(thisOne(here))} holds it up` : `${capitalized(thisOne(here))} says it isn't held yet` };
  /* What a doc has on it, as its rail lists it, when it's on what it's on through something else, such as a capability's gaps through what it's built on. */
  const lists = (x: PeekAt) => {
    const d = peekDoc(state, x) as { gaps?: string[]; tradeoffs?: string[]; decisions?: string[] } | undefined;
    return d ? { gap: d.gaps ?? [], tradeoff: d.tradeoffs ?? [], decision: d.decisions ?? [] } : null;
  };
  const hereHas = lists(here);
  if (hereHas && (at.kind === "gap" || at.kind === "tradeoff" || at.kind === "decision") && hereHas[at.kind].includes(at.id))
    return { line: at.kind === "decision" ? `${capitalized(thisOne(here))} waits on it` : `It bears on ${thisOne(here)}` };
  return null;
}
