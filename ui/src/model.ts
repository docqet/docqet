/*
 * The product showing, as the pages hold it: the server's resources, turned
 * into the docs and figures the pages read (see state.ts). Links stay IDs,
 * and each figure's capabilities and gaps are found among the docs, so a page
 * can follow them. Nothing here works out a figure: each is the server's.
 */

import { useEffect, useEffectEvent, useState } from "react";
import { listCapabilities, type OutcomeStandingResource } from "./services/docqet/capabilities";
import { isAbort, type Showing } from "./services/docqet/client";
import { listComponents } from "./services/docqet/components";
import { listDecisions } from "./services/docqet/decisions";
import { listConcepts } from "./services/docqet/concepts";
import { listAreas } from "./services/docqet/areas";
import { listFeatures } from "./services/docqet/features";
import { listGaps, type GapResource } from "./services/docqet/gaps";
import { listInitiatives } from "./services/docqet/initiatives";
import { listMechanisms } from "./services/docqet/mechanisms";
import { listPersonas } from "./services/docqet/personas";
import { listProblems } from "./services/docqet/problems";
import { listConstraints } from "./services/docqet/constraints";
import { listFindings } from "./services/docqet/findings";
import { listProjects } from "./services/docqet/projects";
import { getRubric } from "./services/docqet/rubric";
import { listRules } from "./services/docqet/rules";
import type {
  AffectedResource,
  DecisionResource,
  DocResource,
  DragResource,
  EvidenceResource,
  ExposureResource,
  PartResource,
  StepResource,
  MaturityResource,
  ReadinessResource,
  RiskResource,
  RiskSummaryResource,
  TechnicalResource,
  WrittenResource,
} from "./services/docqet/shared";
import { getStatus } from "./services/docqet/status";
import { listTradeoffs } from "./services/docqet/tradeoffs";
import {
  READINESS_BANDS,
  RISK_BANDS,
  expectedOutcome,
  rubricDocs,
  type Affected,
  type LeftUnmet,
  type RuleOrConstraint,
  type Capability,
  type CapabilityLevel,
  type Concept,
  type Decision,
  type Doc,
  type DocqetState,
  type Drag,
  type Area,
  type Evidence,
  type Exposure,
  type Feature,
  type Gap,
  type Impact,
  type Part,
  type Step,
  type Initiative,
  type Level,
  type Likelihood,
  type OutcomeStanding,
  type Persona,
  type Problem,
  type Constraint,
  type Project,
  type Reach,
  type Readiness,
  type Risk,
  type RiskAcross,
  type Rubric,
  type Rule,
  type RuleStanding,
  type Status,
  type TechnicalDoc,
  type Tradeoff,
  type Verdict,
  type Written,
  refParts,
} from "./state";

const level = (l: string): CapabilityLevel => (l === "draft" ? null : (l as Level));
const percent = (m: MaturityResource) => m?.percent ?? null;
const declared = (m: MaturityResource) => m?.declared ?? null;
const band = (m: MaturityResource) => (m ? (m.band as Level) : null);

const written = (c: WrittenResource): Written => ({
  project: c.project,
  file: c.file,
  name: c.name,
  description: c.description,
  body: c.body,
  ...(c.role !== undefined || c.title !== undefined ? { role: c.role ?? null, title: c.title ?? null } : {}),
  ...(c.confusedWith ? { confusedWith: c.confusedWith } : {}),
});

/* What every doc has, with its declaration's fields on it, as the pages read them. */
function doc(r: DocResource): Doc {
  const from = r.from.map(written);
  const first = from[0];
  return {
    id: r.id,
    project: r.project,
    file: r.file,
    name: r.name,
    description: r.description,
    body: r.body,
    from,
    ...(first?.confusedWith ? { confusedWith: first.confusedWith } : {}),
  };
}

/*
 * A constraint's doc, with where it comes from as a field of its
 * declaration.
 */
function withSource(d: Doc, source: string | null): Doc {
  if (!source || !d.from.length) return d;
  return { ...d, source, from: [{ ...d.from[0], source }, ...d.from.slice(1)] };
}

const evidence = (e: EvidenceResource): Evidence => ({ implements: e.implements, verifies: e.verifies });

/* Placeholders for the figures, filled in once every doc is there to point at. */
const noExposure: Exposure = { score: null, capabilities: 0, band: null, unacceptable: false, exposedTo: [] };
const noAcross = (): RiskAcross<Gap> => ({ score: null, verdict: null, items: [], counts: { unacceptable: 0, tolerable: 0, acceptable: 0 } });
const noReadiness = (): Readiness => ({
  percent: null,
  band: null,
  maturity: null,
  declared: null,
  levelsToGo: null,
  outcomesUnmet: null,
  atStake: null,
  unmet: { prototype: 0, alpha: 0, beta: 0, ga: 0 },
  drag: null,
  exposure: noExposure,
  levels: [],
  gaps: noAcross(),
  decisions: { counts: { unacceptable: 0, tolerable: 0, acceptable: 0 }, unrated: 0 },
  started: 0,
  notStarted: [],
  steps: [],
  parts: [],
});
const noRisk = (g: GapResource): Risk => ({
  impact: g.impact as Risk["impact"],
  likelihood: g.likelihood as Risk["likelihood"],
  reach: g.reach as Risk["reach"],
  score: 0,
  verdict: "acceptable",
  factors: { impact: 0, likelihood: 0, reach: 0, score: 0 },
  on: [],
  started: 0,
});

/* Everything about the product showing, as the server serves it, read at once. */
async function readProduct(showing: Showing, signal?: AbortSignal) {
  const [
    status,
    projects,
    rubric,
    areas,
    features,
    capabilities,
    rules,
    concepts,
    personas,
    problems,
    constraints,
    initiatives,
    mechanisms,
    components,
    gaps,
    tradeoffs,
    decisions,
    findings,
  ] = await Promise.all([
    getStatus(showing, undefined, signal),
    listProjects(showing, signal),
    getRubric(showing, signal),
    listAreas(showing, signal),
    listFeatures(showing, signal),
    listCapabilities(showing, signal),
    listRules(showing, signal),
    listConcepts(showing, signal),
    listPersonas(showing, signal),
    listProblems(showing, signal),
    listConstraints(showing, signal),
    listInitiatives(showing, signal),
    listMechanisms(showing, signal),
    listComponents(showing, signal),
    listGaps(showing, {}, signal),
    listTradeoffs(showing, signal),
    listDecisions(showing, signal),
    listFindings(showing, signal),
  ]);
  return {
    status,
    projects,
    rubric,
    areas,
    features,
    capabilities,
    rules,
    concepts,
    personas,
    problems,
    constraints,
    initiatives,
    mechanisms,
    components,
    gaps,
    tradeoffs,
    decisions,
    findings,
  };
}

/* The product showing, read from the server and turned into what the pages hold. */
export const loadProduct = async (showing: Showing, signal?: AbortSignal) => modelOf(await readProduct(showing, signal), showing);

/* The product showing, from its resources. */
function modelOf(r: Awaited<ReturnType<typeof readProduct>>, showing: Showing): DocqetState {
  const state: DocqetState = {
    showing,
    projects: r.projects.map((p): Project => ({
      id: p.id,
      name: p.name,
      product: p.product,
      commit: p.commit,
      branch: p.branch,
      source: p.source,
      indexedAt: p.indexedAt,
      maturity: percent(p.maturity),
      declared: declared(p.maturity),
      band: band(p.maturity),
    })),
    areas: r.areas.map((a): Area => ({
      ...doc(a),
      features: a.features,
      capabilities: a.capabilities,
      tradeoffs: a.tradeoffs,
      decisions: a.decisions,
      maturity: percent(a.maturity),
      declared: declared(a.maturity),
      band: band(a.maturity),
      readiness: noReadiness(),
      exposure: noExposure,
    })),
    features: r.features.map((f): Feature => ({
      ...doc(f),
      area: f.area,
      solves: f.solves,
      capabilities: f.capabilities,
      tradeoffs: f.tradeoffs,
      decisions: f.decisions,
      maturity: percent(f.maturity),
      declared: declared(f.maturity),
      band: band(f.maturity),
      readiness: noReadiness(),
      exposure: noExposure,
    })),
    capabilities: r.capabilities.map((c): Capability => ({
      ...doc(c),
      solves: c.solves,
      personas: c.personas,
      usedBy: c.usedBy,
      initiatives: c.initiatives,
      stability: level(c.stability),
      feature: c.feature,
      rules: c.rules,
      constraints: c.constraints,
      concepts: c.concepts,
      gaps: c.gaps,
      tradeoffs: c.tradeoffs,
      decisions: c.decisions,
      builtBy: c.builtBy,
      archetypes: c.archetypes,
      evidence: evidence(c.evidence),
      readiness: noReadiness(),
      exposure: noExposure,
      risk: noAcross(),
      open: { decisions: [], gaps: [], technical: [] },
      ruleStandings: c.ruleStandings as Record<string, RuleStanding>,
      constraintStandings: c.constraintStandings as Record<string, RuleStanding>,
      outcomes: {},
    })),
    rules: r.rules.map((x): Rule => ({
      ...doc(x),
      kind: x.kind,
      capabilities: x.capabilities,
      concepts: x.concepts,
      respects: x.respects,
      gaps: x.gaps,
      evidence: evidence(x.evidence),
      standings: x.standings as Record<string, RuleStanding>,
    })),
    concepts: r.concepts.map((x): Concept => ({ ...doc(x), capabilities: x.capabilities, rules: x.rules })),
    personas: r.personas.map((p): Persona => ({
      ...doc(p),
      role: p.role,
      title: p.title,
      image: p.image,
      problems: p.problems,
      capabilities: p.capabilities,
      features: p.features,
      initiatives: p.initiatives,
      decisions: p.decisions,
      maturity: percent(p.maturity),
      declared: declared(p.maturity),
      band: band(p.maturity),
      readiness: noReadiness(),
      exposure: noExposure,
    })),
    problems: r.problems.map((p): Problem => ({
      ...doc(p),
      personas: p.personas,
      features: p.features,
      capabilities: p.capabilities,
      constraints: p.constraints,
      decisions: p.decisions,
      maturity: percent(p.maturity),
      declared: declared(p.maturity),
      band: band(p.maturity),
      readiness: noReadiness(),
      exposure: noExposure,
    })),
    constraints: r.constraints.map((c): Constraint => ({
      ...withSource(doc(c), c.source),
      source: c.source,
      references: c.references ?? [],
      problems: c.problems,
      followers: c.followers,
      standings: c.standings as Record<string, RuleStanding>,
      respectedBy: c.respectedBy,
      rules: c.rules,
      mechanisms: c.mechanisms,
      gaps: c.gaps,
      evidence: evidence(c.evidence),
      capabilities: c.capabilities,
      decisions: c.decisions,
      maturity: percent(c.maturity),
      declared: declared(c.maturity),
      band: band(c.maturity),
      readiness: noReadiness(),
      exposure: noExposure,
    })),
    initiatives: r.initiatives.map((i): Initiative => ({
      ...doc(i),
      capabilities: i.capabilities,
      features: i.features,
      personas: i.personas,
      maturity: percent(i.maturity),
      declared: declared(i.maturity),
      band: band(i.maturity),
      readiness: noReadiness(),
      exposure: noExposure,
    })),
    mechanisms: r.mechanisms.map(technical),
    components: r.components.map(technical),
    gaps: r.gaps.map((g): Gap => ({
      ...doc(g),
      description: g.description,
      kind: g.kind,
      on: g.on,
      affects: g.affects,
      impact: g.impact as Gap["impact"],
      likelihood: g.likelihood as Gap["likelihood"],
      reach: g.reach as Gap["reach"],
      places: g.places,
      risk: noRisk(g),
      affected: [],
      unmet: [],
    })),
    tradeoffs: r.tradeoffs.map((t): Tradeoff => ({
      ...doc(t),
      description: t.description,
      kind: t.kind,
      on: t.on,
      affects: t.affects,
      benefit: t.benefit,
      drawback: t.drawback,
      places: t.places,
      affected: [],
    })),
    /* Each decision's risk is found once every capability is there to point at. */
    decisions: r.decisions.map((d): Decision => ({
      ...doc(d),
      kind: d.kind,
      on: d.on,
      question: d.question,
      affects: d.affects,
      impact: d.impact as Impact | null,
      likelihood: d.likelihood as Likelihood | null,
      reach: d.reach as Reach | null,
      risk: null,
    })),
    findings: r.findings.map((p) => ({
      type: p.type,
      subject: p.subject,
      capabilities: p.capabilities,
      message: p.message,
      advisory: p.advisory,
      ...(p.target ? { target: p.target } : {}),
    })),
    rubric: r.rubric.qualities.length ? (r.rubric as Rubric) : null,
    ...rubricDocs(r.rubric.qualities.length ? (r.rubric as Rubric) : null),
    status: {
      maturity: percent(r.status.maturity),
      declared: declared(r.status.maturity),
      band: band(r.status.maturity),
      readiness: noReadiness(),
      exposure: noExposure,
      risk: noAcross(),
    },
  };

  /* Now every doc is there, find what each figure points at. Each resource and its doc are in the same order, so they're paired by place: gaps first, since every figure about them carries their risk. */
  const { risk, decisionRisk, across, exposure, readiness, affected, leftUnmet, outcome, gaps, decisions, technicals, some } = converters(state);
  r.gaps.forEach((x, i) => (state.gaps[i].risk = risk(x)));
  r.decisions.forEach((x, i) => (state.decisions[i].risk = decisionRisk(x)));
  r.areas.forEach((x, i) => Object.assign(state.areas[i], { readiness: readiness(x.readiness), exposure: exposure(x.exposure) }));
  r.features.forEach((x, i) => Object.assign(state.features[i], { readiness: readiness(x.readiness), exposure: exposure(x.exposure) }));
  r.personas.forEach((x, i) => Object.assign(state.personas[i], { readiness: readiness(x.readiness), exposure: exposure(x.exposure) }));
  r.problems.forEach((x, i) => Object.assign(state.problems[i], { readiness: readiness(x.readiness), exposure: exposure(x.exposure) }));
  r.constraints.forEach((x, i) => Object.assign(state.constraints[i], { readiness: readiness(x.readiness), exposure: exposure(x.exposure) }));
  r.initiatives.forEach((x, i) => Object.assign(state.initiatives[i], { readiness: readiness(x.readiness), exposure: exposure(x.exposure) }));
  r.mechanisms.forEach((x, i) => (state.mechanisms[i].risk = across(x.risk)));
  r.components.forEach((x, i) => (state.components[i].risk = across(x.risk)));
  r.capabilities.forEach((x, i) =>
    Object.assign(state.capabilities[i], {
      readiness: readiness(x.readiness),
      exposure: exposure(x.exposure),
      risk: across(x.risk),
      open: {
        decisions: some(
          decisions,
          x.open.decisions.map((d) => d.id),
        ),
        gaps: some(gaps, x.open.gaps),
        technical: x.open.technical.flatMap((t) => {
          const gap = gaps.get(t.gap);
          const on = technicals.get(t.on);
          return gap && on ? [{ gap, on }] : [];
        }),
      },
      outcomes: Object.fromEntries(x.outcomes.map((o) => [o.outcome, outcome(o)])),
    }),
  );
  r.gaps.forEach((x, i) => Object.assign(state.gaps[i], { affected: x.affected.flatMap(affected), unmet: x.unmet.flatMap(leftUnmet) }));
  r.tradeoffs.forEach((x, i) => (state.tradeoffs[i].affected = x.affected.flatMap(affected)));
  state.status = {
    maturity: percent(r.status.maturity),
    declared: declared(r.status.maturity),
    band: band(r.status.maturity),
    readiness: readiness(r.status.readiness),
    exposure: exposure(r.status.exposure),
    risk: across(r.status.risk),
  };
  return state;
}

/*
 * How the server's figures become the pages', given every doc showing, so
 * each figure's capabilities and gaps can be found among them.
 */
function converters(state: DocqetState) {
  const byId = <T extends { id: string }>(list: T[]) => new Map(list.map((x) => [x.id, x]));
  const capabilities = byId(state.capabilities);
  const gaps = byId(state.gaps);
  const features = byId(state.features);
  const areas = byId(state.areas);
  const tradeoffs = byId(state.tradeoffs);
  const decisions = byId(state.decisions);
  const rules = byId(state.rules);
  const constraints = byId(state.constraints);
  const technicals = new Map([...state.mechanisms, ...state.components].map((t) => [`${t.kind}:${t.id}`, t]));
  const some = <T>(map: Map<string, T>, ids: string[]) => ids.flatMap((id) => map.get(id) ?? []);

  /* A risk from its ratings, with the capabilities it counts on that are showing. */
  const riskOf = (impact: Impact, likelihood: Likelihood, reach: Reach, r: RiskResource): Risk => ({
    impact,
    likelihood,
    reach,
    score: r.score,
    verdict: r.verdict as Verdict,
    factors: r.factors,
    on: some(capabilities, r.on),
    started: r.started,
  });
  const risk = (g: GapResource): Risk => riskOf(g.impact as Impact, g.likelihood as Likelihood, g.reach as Reach, g.risk);
  /* A rated decision's risk, read as a gap's is, about what its answer could change; null when it isn't rated. */
  const decisionRisk = (d: DecisionResource): Risk | null =>
    d.risk && d.impact && d.likelihood && d.reach ? riskOf(d.impact as Impact, d.likelihood as Likelihood, d.reach as Reach, d.risk) : null;
  const across = (a: RiskSummaryResource): RiskAcross<Gap> => ({
    score: a.score,
    verdict: a.verdict as Verdict | null,
    items: a.gaps.flatMap((s) => {
      const item = gaps.get(s.gap);
      if (!item) return [];
      return [{ item, risk: item.risk, score: s.score, verdict: s.verdict as Verdict }];
    }),
    counts: { unacceptable: a.counts.unacceptable ?? 0, tolerable: a.counts.tolerable ?? 0, acceptable: a.counts.acceptable ?? 0 },
  });
  const exposure = (e: ExposureResource): Exposure => ({
    score: e.score,
    capabilities: e.capabilities,
    band: RISK_BANDS.find((b) => b.id === e.band) ?? null,
    unacceptable: e.unacceptable,
    /* Each left out when its capability isn't showing, and each gap or decision when it isn't. */
    exposedTo: (e.exposedTo ?? []).flatMap((x) => {
      const capability = capabilities.get(x.capability);
      if (!capability) return [];
      const open = (x.open ?? []).flatMap((o) => {
        const gap = o.gap ? (gaps.get(o.gap) ?? null) : null;
        const decision = o.decision ? (decisions.get(o.decision.id) ?? null) : null;
        return gap || decision ? [{ gap, decision, score: o.score }] : [];
      });
      return [{ capability, open, score: x.score, declared: x.declared, share: x.share }];
    }),
  });
  const readiness = (x: ReadinessResource): Readiness => ({
    percent: x.percent,
    band: READINESS_BANDS.find((b) => b.name === x.band) ?? null,
    maturity: x.maturity,
    declared: x.declared,
    levelsToGo: x.levelsToGo ?? null,
    outcomesUnmet: x.outcomesUnmet ?? null,
    atStake: x.atStake,
    unmet: x.unmet ?? { prototype: 0, alpha: 0, beta: 0, ga: 0 },
    drag: x.drag ? drag(x.drag) : null,
    exposure: exposure(x.exposure),
    levels: x.levels.map(level),
    gaps: across(x.gaps),
    decisions: {
      counts: {
        unacceptable: x.decisions.counts.unacceptable ?? 0,
        tolerable: x.decisions.counts.tolerable ?? 0,
        acceptable: x.decisions.counts.acceptable ?? 0,
      },
      unrated: x.decisions.unrated,
    },
    started: x.started,
    notStarted: some(capabilities, x.notStarted),
    steps: x.steps.flatMap(step),
    parts: x.parts.flatMap(part),
  });
  /* What drags a readiness most, with what would give back most left null when it isn't showing. */
  const drag = (x: DragResource): Drag => ({
    part: x.part,
    points: x.points,
    capability: x.capability ? (capabilities.get(x.capability) ?? null) : null,
    gap: x.gap ? (gaps.get(x.gap) ?? null) : null,
    decision: x.decision ? (decisions.get(x.decision) ?? null) : null,
    givesBack: x.givesBack,
  });
  const step = (x: StepResource): Step[] => {
    const capability = x.capability ? (capabilities.get(x.capability) ?? null) : null;
    const gap = x.gap ? (gaps.get(x.gap) ?? null) : null;
    const decided = x.decision ? (decisions.get(x.decision.id) ?? null) : null;
    const feature = x.feature ? (features.get(x.feature) ?? null) : null;
    const area = x.area ? (areas.get(x.area) ?? null) : null;
    if (
      (x.kind === "promote" && !capability) ||
      (x.kind === "promote-feature" && !feature) ||
      (x.kind === "promote-area" && !area) ||
      (x.kind === "close" && !gap) ||
      (x.kind === "answer" && !decided) ||
      ((x.kind === "close-several" || x.kind === "answer-several") && !feature && !area)
    )
      return [];
    return [
      {
        kind: x.kind,
        capability,
        from: x.from ? level(x.from) : null,
        to: x.to ? level(x.to) : null,
        feature,
        area,
        gap,
        decision: decided,
        steps: (x.steps ?? []).flatMap(step),
        capabilities: some(capabilities, x.capabilities),
        readiness: x.readiness,
        maturity: x.maturity,
        exposure: x.exposure,
        gain: x.gain,
        band: READINESS_BANDS.find((b) => b.name === x.band) ?? null,
      },
    ];
  };
  /* A part, left out when what it is isn't showing. */
  const part = (x: PartResource): Part[] => {
    const area = x.area ? (areas.get(x.area) ?? null) : null;
    const feature = x.feature ? (features.get(x.feature) ?? null) : null;
    const capability = x.capability ? (capabilities.get(x.capability) ?? null) : null;
    const steps = x.steps.flatMap(step);
    if ((x.kind === "area" && !area) || (x.kind === "feature" && !feature) || (x.kind === "capability" && !capability)) return [];
    if ((x.kind === "gap" || x.kind === "decision" || x.kind === "promotion") && !steps.length) return [];
    return [{ kind: x.kind, area, feature, capability, capabilities: some(capabilities, x.capabilities), steps }];
  };
  /* A rule or constraint by its reference, `rule:<id>` or `constraint:<id>`, left out when it isn't showing. */
  const ruleOrConstraint = (ref: string): RuleOrConstraint[] => {
    const { type, id } = refParts(ref);
    if (type === "rule") {
      const rule = rules.get(id);
      return rule ? [{ kind: "rule", rule }] : [];
    }
    const constraint = type === "constraint" ? constraints.get(id) : undefined;
    return constraint ? [{ kind: "constraint", constraint }] : [];
  };
  const affected = (a: AffectedResource): Affected[] => {
    if (a.kind === "outcome") {
      const found = expectedOutcome(state.rubric, a.ref);
      return found ? [{ kind: "outcome", ...found }] : [];
    }
    return ruleOrConstraint(a.ref);
  };
  /* An outcome a gap leaves unmet, left out when its capability or the outcome isn't showing. */
  const leftUnmet = (u: GapResource["unmet"][number]): LeftUnmet[] => {
    const capability = capabilities.get(u.capability);
    const found = expectedOutcome(state.rubric, u.outcome);
    return capability && found ? [{ capability, ...found, through: u.through.flatMap(ruleOrConstraint) }] : [];
  };
  const outcome = (o: OutcomeStandingResource): OutcomeStanding => ({
    standing: o.standing as OutcomeStanding["standing"],
    gaps: some(gaps, o.gaps),
    tradeoffs: some(tradeoffs, o.tradeoffs),
    decisions: some(
      decisions,
      o.decisions.map((d) => d.id),
    ),
    by: some(technicals, o.by),
    unheld: o.unheld.flatMap((u) => ruleOrConstraint(u.ref).map((held) => ({ held, gaps: some(gaps, u.gaps) }))),
  });

  return { risk, decisionRisk, across, exposure, readiness, affected, leftUnmet, outcome, gaps, decisions, technicals, some };
}

function technical(t: TechnicalResource): TechnicalDoc {
  return {
    ...doc(t),
    kind: t.kind,
    applies: t.applies,
    respects: t.respects,
    within: t.within,
    archetype: t.archetype,
    parts: t.parts,
    capabilities: t.capabilities,
    meets: t.meets,
    gaps: t.gaps,
    tradeoffs: t.tradeoffs,
    decisions: t.decisions,
    evidence: evidence(t.evidence),
    risk: noAcross(),
  };
}

/*
 * A read from the server, as a view shows it: what was read (null until it
 * arrives, and after a failure), whether it's on its way, whether it failed,
 * and a way to try again. `previous` is the last answer for any key, for a
 * view that keeps what's on screen while the next arrives.
 */
/* A read's answer as it stands. `error` is why its last attempt failed, or null. */
export type Read<T> = { data: T | null; previous: T | null; loading: boolean; error: Error | null; retry: () => void };

const ids = new WeakMap<object, number>();
let lastId = 0;
/* A number for an object, the same each time, so a read's key can say which product it was for. */
export function idOf(o: object): number {
  if (!ids.has(o)) ids.set(o, ++lastId);
  return ids.get(o)!;
}

/*
 * Read with `read` whenever `key` names something, again whenever the key
 * changes, and again on retry. The read before is cancelled, and only an
 * answer for the current key and attempt shows, so a slow answer for an old
 * key never replaces a newer one. With no key, nothing is read.
 */
export function useRead<T>(key: string | null, read: (signal: AbortSignal) => Promise<T>): Read<T> {
  const [attempt, setAttempt] = useState(0);
  const [got, setGot] = useState<{ key: string; attempt: number; data: T | null; error: Error | null } | null>(null);
  const [previous, setPrevious] = useState<T | null>(null);
  const run = useEffectEvent(read);
  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();
    run(controller.signal).then(
      (data) => {
        setGot({ key, attempt, data, error: null });
        setPrevious(data);
      },
      (e: unknown) => {
        if (isAbort(e)) return;
        const error = e instanceof Error ? e : new Error(String(e));
        console.error("A read from the server failed", error);
        setGot({ key, attempt, data: null, error });
      },
    );
    return () => controller.abort();
  }, [key, attempt]);
  const mine = got && got.key === key && got.attempt === attempt ? got : null;
  return {
    data: mine?.data ?? null,
    previous,
    loading: key !== null && !mine,
    error: mine?.error ?? null,
    retry: () => setAttempt((a) => a + 1),
  };
}

/*
 * The figures of the capabilities a for names, as the server works them out,
 * for a set no doc's own figures cover: those in a feature that a
 * persona uses, as `persona:<id>,feature:<id>`. With initiative, within that
 * initiative instead of what's showing. With in, one of its parts, its
 * steps are that part's, while its figures stay its own; with in and no
 * for, a part of everything showing. With neither, nothing is read.
 */
export function useStatusFor(state: DocqetState, forRef: string | null, initiative?: string | null, inRef?: string | null): Read<Status> {
  return useRead(forRef || inRef ? `${idOf(state)}|${forRef ?? ""}|${initiative ?? ""}|${inRef ?? ""}` : null, async (signal) => {
    const showing = initiative === undefined ? state.showing : { ...state.showing, initiative };
    const r = await getStatus(showing, forRef, signal, inRef);
    const { readiness, exposure, across } = converters(state);
    return {
      maturity: r.maturity?.percent ?? null,
      declared: r.maturity?.declared ?? null,
      band: (r.maturity?.band ?? null) as Level | null,
      readiness: readiness(r.readiness),
      exposure: exposure(r.exposure),
      risk: across(r.risk),
    };
  });
}

/*
 * Some of the server's scored gaps, as one: riskiest first, the highest score
 * of them and its verdict, and how many fall in each verdict. It works out no
 * score, only keeps, orders and counts the server's, for a view that shows
 * some of a figure's gaps, such as a persona's own without what their
 * capabilities are built on.
 */
export function summed(items: RiskAcross<Gap>["items"]): RiskAcross<Gap> {
  const top = items[0];
  const counts = { unacceptable: 0, tolerable: 0, acceptable: 0 };
  for (const i of items) counts[i.verdict]++;
  return { score: top?.score ?? null, verdict: top?.verdict ?? null, items, counts };
}

/* The gaps of a figure that keep passes, scored as the figure scored them. */
export const someOf = (across: RiskAcross<Gap>, keep: (gap: Gap) => boolean): RiskAcross<Gap> => summed(across.items.filter((i) => keep(i.item)));

/* Some gaps, each scored anywhere it shows, as the server scored it: those a concept's rules don't hold for yet. */
export const gapsAcross = (gaps: Gap[]): RiskAcross<Gap> =>
  summed(gaps.map((g) => ({ item: g, risk: g.risk, score: g.risk.score, verdict: g.risk.verdict })).sort((a, b) => b.score - a.score));
