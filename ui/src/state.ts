import type { Showing } from "./services/docqet/client";
import { STABILITY_LEVEL_IDS, type StabilityLevelId } from "./components/stability/stability";
import { ANY_INITIATIVE, NO_INITIATIVE } from "./scope";
import { docHref, sectionHref, sectionOf, type Route, type Section, type Side } from "./routes";

/*
 * What the pages hold about the product showing (DocqetState): each doc, put
 * together across its projects, with the figures the server works out for
 * it, as model.ts builds them from the server's resources.
 */

/* A stability level, as state.json and the design components both name it: "ga". */
export type Level = StabilityLevelId;

/* A capability's level: one of the four, or null while it's a draft, declared and not started, as the design components take it. */
export type CapabilityLevel = Level | null;

/*
 * Which side a gap, tradeoff or open decision is on, as its `kind` says:
 * product, what someone using the product would notice, or technical, what
 * only someone working on the code would.
 */
export type OpenKind = "product" | "technical";

/*
 * An open decision: a question nobody has answered yet, a doc of its own,
 * named in a few words, on one or more docs. Answering one deletes it, so
 * every decision is open. Its description is empty: its question says what
 * it is.
 */
export type Decision = Doc & {
  kind: OpenKind;
  /* The docs it's on, as references, such as `capability:room-booking`. */
  on: string[];
  question: string;
  /*
   * The expected outcomes it leaves open until it's answered, as
   * `outcome:<quality>/<level>/<id>`. Never a gap or a tradeoff: a gap and
   * a decision are never about the same thing, and a tradeoff in question
   * is replaced by a decision.
   */
  affects: string[];
  /*
   * What its answer could change for the people relying on what's there
   * now, rated on a gap's scales but read about the change: all three, or
   * all null when it isn't rated.
   */
  impact: Impact | null;
  likelihood: Likelihood | null;
  reach: Reach | null;
  /* What's at stake in its answer changing what people rely on, as the server scores it: null when it isn't rated. */
  risk: Risk | null;
};

/* What a concept is easily mistaken for: another concept, as linked, or a word that isn't one, and how they differ. */
export type Confusion = { concept: string | null; term: string | null; summary: string };

/*
 * The frontmatter fields that say something rather than link, so each is its
 * declaration's own, as its body is: what a concept is confused with. The
 * other types have none. Text values are Markdown.
 */
export type Fields = {
  confusedWith?: Confusion[];
};

/* Every text a declaration's fields hold, for search. */
export const fieldsText = (f: Fields): string => (f.confusedWith ?? []).flatMap((c) => [c.concept, c.term, c.summary].filter(Boolean)).join(" ");

/*
 * What one project writes about a doc: its declaration, in the one project
 * that declares it, or another project's contribution to a capability, which
 * has only a body, its name and description empty.
 */
export type Written = Fields & {
  /* The project that writes it, and its file, from that project's folder. */
  project: string;
  file: string;
  name: string;
  description?: string;
  /* A persona's role and title. */
  role?: string | null;
  title?: string | null;
  /* Its body: free Markdown, exactly as written, with no structure to rely on. */
  body: string;
};

/*
 * A doc, declared once, in one project, with what other projects contribute
 * to it (see combine). Its name, description, body and file are its
 * declaration's.
 */
export type Doc = Fields & {
  id: string;
  /* The project that declares it. */
  project: string;
  file: string;
  name: string;
  description?: string;
  body: string;
  /* What's written about it: its declaration first, then each contribution. */
  from: Written[];
};

/* A group of features, so a large product can be seen a part at a time. It has no language of its own. */
export type Area = Doc & {
  /* The product rules every feature in it keeps to, by ID; most areas have none. */
  rules: string[];
  /* The features that name it, by name. */
  features: string[];
  /* Every capability in those features. */
  capabilities: string[];
  /* The tradeoffs and open decisions on it, by ID. */
  tradeoffs: string[];
  decisions: string[];
  /* 0 to 100, what its features earn, or null with none, as the server works it out. */
  maturity: number | null;
  /* What its maturity would be with every outcome its capabilities' levels expect met: the levels alone. */
  declared: number | null;
  band: Level | null;
  /* Every capability in its features: how ready, and how exposed. */
  readiness: Readiness;
  exposure: Exposure;
};

/* A part of what the product offers, grouping the capabilities in it. */
export type Feature = Doc & {
  /* The area it names, or null. */
  area: string | null;
  /* The problems it solves: each with how, if it says, and the capabilities the answer relies on, by ID, none when it's all of them. */
  solves: Claim[];
  /* The capabilities that name it, by name. */
  capabilities: string[];
  /* 0 to 100, what its capabilities earn of their levels, each once, or null with none. */
  maturity: number | null;
  /* What its maturity would be with every outcome its capabilities' levels expect met: the levels alone. */
  declared: number | null;
  band: Level | null;
  /* Its tradeoffs, such as capabilities we've decided never to build, and the open decisions on it, by ID. */
  tradeoffs: string[];
  decisions: string[];
  readiness: Readiness;
  exposure: Exposure;
};

/* A problem a feature solves, by ID, with how, if it says, and the capabilities it's through, by ID, none when it's all of them. */
export type Claim = { problem: string; how: string | null; through: string[] };

export type Capability = Doc & {
  /* The problems it solves: those of its feature's claims that rely on it. */
  solves: string[];
  /* The personas it serves: those of the problems it solves. */
  personas: string[];
  /* The personas who use it: who take its action themselves. */
  usedBy: string[];
  /* The initiatives it's part of. In none, it shows only when everything does. */
  initiatives: string[];
  /* Its declared level, null for a draft. */
  stability: CapabilityLevel;
  /* The feature it's in, or null. */
  feature: string | null;
  /* The product rules it follows. */
  rules: string[];
  concepts: string[];
  /* The entries it uses, by ID. */
  entries: string[];
  /* The product gaps, tradeoffs and open decisions on it, by ID. */
  gaps: string[];
  tradeoffs: string[];
  decisions: string[];
  /* The mechanisms that apply to it and the components that list it, as `mechanism:<id>` or `component:<id>`, worked out from their `capabilities`. */
  builtBy: string[];
  /* The archetypes of the components that list it, by ID: what kinds of thing build it. */
  archetypes: string[];
  evidence: Evidence;
  readiness: Readiness;
  exposure: Exposure;
  /* Every gap on it, its own and those of what it's built on, scored on it. */
  risk: RiskAcross<Gap>;
  open: Open;
  /* How it stands on each rule it follows, by the rule's ID, and on each of the rubric's outcomes, by the outcome's. */
  ruleStandings: Record<string, RuleStanding>;
  outcomes: Record<string, OutcomeStanding>;
};

/*
 * How part of the software is built, in the code's words: a mechanism, how
 * something works across a whole project, or a component, one part of the code
 * as the code names it. Neither has a level; each holds the technical gaps,
 * tradeoffs and open decisions about it. A component lists the capabilities
 * that rely on it; a mechanism applies to every capability its project serves,
 * which the indexer writes as its `capabilities`, or, applying to its
 * product, to every capability any project in the product serves, which
 * combining adds. Projects that declare the same one contribute to it, as with
 * features.
 */
export type TechnicalKind = "mechanism" | "component";
export type TechnicalDoc = Doc & {
  kind: TechnicalKind;
  /* What a mechanism applies to: its project's capabilities, or its product's. A component's is always "project", and means nothing. */
  applies: "project" | "product";
  /* The technical rules it follows, and how it stands on each, by the rule's ID. */
  rules: string[];
  ruleStandings: Record<string, RuleStanding>;
  /* A component's: the bigger component it's within, and the archetype it is, its own or its bigger component's, by ID. Null for a mechanism. */
  within: string | null;
  archetype: string | null;
  /* A component's parts: the components within it, by ID. */
  parts: string[];
  capabilities: string[];
  /* The expected outcomes it meets for the capabilities it serves, as `outcome:<quality>/<level>/<id>`. */
  meets: string[];
  /* The technical gaps, tradeoffs and open decisions on it, by ID. */
  gaps: string[];
  tradeoffs: string[];
  decisions: string[];
  evidence: Evidence;
  /* What's at stake in its gaps, anywhere they show. */
  risk: RiskAcross<Gap>;
};

/*
 * A place an annotation is on: the file, from its project's folder, and the
 * lines of what it's on, `line` to `end`, found the same way in any language,
 * test or not. It never holds the code: that's read from the working tree or
 * the repository. `project` is the project the file is in.
 */
export type EvidencePlace = {
  project?: string;
  file: string;
  line: number;
  end: number;
  /* What a rule's evidence is for, as references, or none when it's for everything that follows the rule. */
  scope?: string[];
};

/* What a rule, capability, mechanism or component has as evidence, if anyone gave it any: the places annotated as implementing it, and as verifying it. */
export type Evidence = { implements: EvidencePlace[]; verifies: EvidencePlace[] };

/*
 * A constraint on the solution that must always hold, one across the
 * product: a product rule, on what the software does, which capabilities
 * follow, or a technical rule, on how it's built, which mechanisms and
 * components follow. A feature's rules are its capabilities', and those
 * its area follows for every feature in it.
 */
export type Rule = Doc & {
  kind: Side;
  /* The law, contract or policy it comes from, or null for a rule that's the business's or the team's own. */
  source: string | null;
  /* The documents it comes from, such as a law's articles, each named, with a link where there's one. */
  references: Reference[];
  /* What follows it, worked out from their `rules`: capabilities for a product rule, mechanisms and components for a technical one. */
  capabilities: string[];
  /* The areas that follow it for every feature in them, and those features with something started. */
  areas: string[];
  features: string[];
  mechanisms: string[];
  components: string[];
  concepts: string[];
  evidence: Evidence;
  /* The gaps that say something that follows it doesn't hold to it yet, worked out from what they affect. */
  gaps: string[];
  /* How each doc that follows it stands on it, by reference, such as `capability:invoices`. */
  standings: Record<string, RuleStanding>;
};

/* A document a rule comes from: its name, and its address, or null with none. */
export type Reference = { name: string; url: string | null };

/* What follows a rule, as references, such as `capability:invoices`. */
export const followersOfRule = (r: Rule): string[] => [
  ...r.features.map((id) => `feature:${id}`),
  ...r.capabilities.map((id) => `capability:${id}`),
  ...r.mechanisms.map((id) => `mechanism:${id}`),
  ...r.components.map((id) => `component:${id}`),
];

/* Which side-nav section a view is under: a technical rule's page is under the technical side's Rules, which only the rule's kind says. */
export const sectionIn = (state: DocqetState, route: Route): Section =>
  route.kind === "doc" && route.doc === "rule" && find(state.rules, route.id)?.kind === "technical" ? "technical-rules" : sectionOf(route);

/* `entries` are those it says the kind of. */
export type Concept = Doc & { capabilities: string[]; rules: string[]; entries: string[] };

/*
 * One of the known things a concept names, such as Addition, a topic, or
 * Card, a payment method. It can be within another, as Addition is within
 * Math. Capabilities say which they use. Like a concept, it has no level,
 * readiness, gaps or decisions.
 */
export type Entry = Doc & {
  /* The concept that says what kind of thing it is, or null. */
  is: string | null;
  /* The entry it's within, or null, and those directly within it. */
  within: string | null;
  parts: string[];
  /* The capabilities that use it directly. */
  capabilities: string[];
};

/*
 * A type of person the software serves, one across the product. What it
 * relates to is worked out from the problems that name it, the
 * capabilities that solve those, and the initiatives that name it.
 */
export type Persona = Doc & {
  /* How they use the software, such as the role it gives them, and the job title they hold. Either can be null. */
  role: string | null;
  title: string | null;
  /* Its picture's URL. */
  image: string | null;
  /* The problems they have. */
  problems: string[];
  /* Every capability they use, and the features those are in. */
  capabilities: string[];
  features: string[];
  /* The initiatives that name it: whose work is for them. In none, it shows only when everything does. */
  initiatives: string[];
  /* The open decisions on it, by ID. */
  decisions: string[];
  /* What they use: how mature, ready and exposed it is. */
  maturity: number | null;
  /* What its maturity would be with every outcome its capabilities' levels expect met: the levels alone. */
  declared: number | null;
  band: Level | null;
  readiness: Readiness;
  exposure: Exposure;
};

/*
 * A pain point one or more personas share, in their words, never naming the
 * software: why it exists. One across the product. Capabilities say which
 * problems they solve; nothing solving it is shown as such.
 */
export type Problem = Doc & {
  /* The personas who have it. */
  personas: string[];
  /* The features that solve it, each with how, if it says. */
  features: { feature: string; how: string | null }[];
  /* Every capability that solves it, those the features solving it rely on, drafts among them. */
  capabilities: string[];
  /* The open decisions on it, by ID. */
  decisions: string[];
  /* What solves it: how mature, ready and exposed it is. */
  maturity: number | null;
  /* What its maturity would be with every outcome its capabilities' levels expect met: the levels alone. */
  declared: number | null;
  band: Level | null;
  readiness: Readiness;
  exposure: Exposure;
};

/*
 * A body of work, such as the MVP or what comes after it, one across the
 * product. It names the personas its work is for; its capabilities are those
 * that list it.
 */
export type Initiative = Doc & {
  /* Every capability that lists it, and the features those are in. */
  capabilities: string[];
  features: string[];
  /* The personas it names: who its work is for. */
  personas: string[];
  maturity: number | null;
  /* What its maturity would be with every outcome its capabilities' levels expect met: the levels alone. */
  declared: number | null;
  band: Level | null;
  readiness: Readiness;
  exposure: Exposure;
};

/*
 * What a gap does to those it reaches when it bites, worst first: how severe it is, whoever it reaches.
 */
export const IMPACTS = ["damaging", "blocking", "inconvenient", "negligible"] as const;
export type Impact = (typeof IMPACTS)[number];
/* How likely it is to bite within a year, most first. */
export const LIKELIHOODS = ["certain", "expected", "possible", "unlikely"] as const;
export type Likelihood = (typeof LIKELIHOODS)[number];
/* What share of the people the software serves it would reach if it bit, most first. */
export const REACHES = ["all", "most", "some", "few"] as const;
export type Reach = (typeof REACHES)[number];

/*
 * A known gap: something we intend to close, when and how we choose, a doc
 * of its own, on one or more docs. Its name says what falls short, in a few
 * words, and its description in a sentence or two. A product one is what
 * someone using the product would notice; a technical one, on a mechanism or
 * component, what only someone working on the code would.
 */
export type Gap = Doc & {
  description: string;
  kind: OpenKind;
  /* The docs it's on, as references, such as `capability:room-booking`. */
  on: string[];
  /*
   * What it falls short of: expected outcomes, as
   * `outcome:<quality>/<level>/<id>`, and rules it doesn't hold to yet, as
   * `rule:<id>`.
   */
  affects: string[];
  /* What it does to those it reaches when it bites, how likely it is to bite, and how many it would reach. */
  impact: Impact;
  likelihood: Likelihood;
  reach: Reach;
  /* Where it shows in the code, from `docqet:gap` annotations. */
  places: EvidencePlace[];
  /* What's at stake in leaving it open, and what it affects. */
  risk: Risk;
  affected: Affected[];
  /* Every expected outcome it leaves unmet, on each capability it counts on whose level expects it, as the server works it out. */
  unmet: LeftUnmet[];
};

/* A tradeoff: what we chose, in a few words and a sentence or two, its benefit, and its drawback. A doc of its own, on one or more docs. */
export type Tradeoff = Doc & {
  description: string;
  kind: OpenKind;
  /* The docs it's on, as references. */
  on: string[];
  /* The expected outcomes it falls short of on purpose, as `outcome:<quality>/<level>/<id>`. */
  affects: string[];
  /* What we hope to get by choosing it, or null when it isn't written down. */
  benefit: string | null;
  /* What we give up or risk in return. */
  drawback: string;
  /* The code it explains, from `docqet:tradeoff` annotations. */
  places: EvidencePlace[];
  affected: Affected[];
};

/* The expected outcomes a gap, tradeoff or decision affects, as `outcome:<quality>/<level>/<id>`. */
export const outcomesAffected = (item: { affects: string[] }) => item.affects.filter((ref) => ref.startsWith("outcome:"));

/* The rules a gap affects, by ID. */
export const rulesAffected = (gap: Gap) => gap.affects.filter((ref) => ref.startsWith("rule:")).map((ref) => ref.slice("rule:".length));

/* A reference's parts: `capability:room-booking` is the capability `room-booking`. */
export const refParts = (ref: string) => ({ type: ref.slice(0, ref.indexOf(":")), id: ref.slice(ref.indexOf(":") + 1) });

/* What a gap, tradeoff or decision is on, each as its type and ID. */
export const onOf = (item: { on: string[] }) => item.on.map(refParts);

/* A doc a gap, tradeoff or decision can be on, by its type and ID, or undefined when it isn't showing. */
export function docOf(state: DocqetState, type: string, id: string): Doc | undefined {
  const lists: Record<string, Doc[]> = {
    area: state.areas,
    feature: state.features,
    capability: state.capabilities,
    persona: state.personas,
    problem: state.problems,
    mechanism: state.mechanisms,
    component: state.components,
  };
  return find(lists[type] ?? [], id);
}

/*
 * The stability rubric: what each level generally means and expects, by
 * quality, with an entry for every level. An outcome applies from its level
 * up, through `until` where a higher level replaces it. An entry without
 * outcomes expects nothing new at its level, and only guides. It's a
 * guideline, not a gate: implementation and overengineering are examples to
 * judge by.
 */
export type RubricExample = { text: string; kinds: string[] };
export type ExpectedOutcome = {
  /* Its reference, as what affects or meets it names it: `outcome:<quality>/<level>/<id>`. */
  id: string;
  level: Level;
  /* A headline of a few words, for lists and the rubric's grid. */
  name: string;
  /* What should be true of the work: the sentence the name only labels, and what's expected. */
  expectation: string;
  until: Level | null;
  /*
   * Where it's worked out from, when nobody writes it in any `affects` or
   * `meets`: `follows` for whether the rules a capability
   * follows hold, so a gap affecting one leaves it unmet. Null for the rest.
   */
  from: "follows" | null;
  /* How meeting it might look ("How it might look"), each with the kinds of software it may suit, or none where it isn't tagged. */
  implementation: RubricExample[];
  /* Work that may be more than its level needs, tagged the same way. */
  overengineering: RubricExample[];
};
export type RubricLevel = {
  level: Level;
  /* How much the level asks of the quality, in a sentence, or null where it expects nothing. */
  summary: string | null;
  outcomes: ExpectedOutcome[];
  /* Only where it has no outcomes: how work on the quality might look at this level. */
  implementation: RubricExample[];
  overengineering: RubricExample[];
};
export type RubricQuality = { id: string; name: string; question: string; why: string; levels: RubricLevel[] };
export type RubricKind = { id: string; name: string };
export type Rubric = { kinds: RubricKind[]; qualities: RubricQuality[] };

/*
 * What the indexer found wrong. An advisory one is shown, but never fails a
 * check. `target` is the ref it's about, for defined-elsewhere: a product
 * doc a project links to but doesn't declare.
 */
export type Finding = { type: string; subject: string; capabilities: string[]; message: string; advisory: boolean; target?: string };

/* The findings that fail a check: those that aren't advisory. */
export const failingFindings = (state: DocqetState) => state.findings.filter((f) => !f.advisory);

/* What the page shows at once: the projects it's showing, and everything they define, together. */
export type DocqetState = {
  projects: Project[];
  areas: Area[];
  features: Feature[];
  capabilities: Capability[];
  rules: Rule[];
  concepts: Concept[];
  entries: Entry[];
  personas: Persona[];
  problems: Problem[];
  initiatives: Initiative[];
  mechanisms: TechnicalDoc[];
  components: TechnicalDoc[];
  gaps: Gap[];
  tradeoffs: Tradeoff[];
  decisions: Decision[];
  findings: Finding[];
  /* The rubric, the same for every project: the first project's, or null if none has one. */
  rubric: Rubric | null;
  /* The rubric's qualities and expected outcomes, as docs every project has without declaring them. */
  qualities: QualityDoc[];
  outcomes: OutcomeDoc[];
  /* Everything showing at a glance: its maturity, readiness and exposure, and what's at stake in every gap. */
  status: Status;
  /* What's showing, as the server was asked for it, to ask it more. */
  showing: Showing;
};

/* What's showing at a glance, as the server works it out. */
export type Status = { maturity: number | null; declared: number | null; band: Level | null; readiness: Readiness; exposure: Exposure; risk: RiskAcross<Gap> };

/* A place where software is defined, with its maturity from every started capability it shows, as the server works it out. */
export type Project = {
  id: string;
  name: string;
  /* The product it's part of: the one its docqet.yaml declares, or else a product of its own, named for it. */
  product: { id: string; name: string };
  commit: string;
  /* The branch it was indexed on, or "" when HEAD was detached. */
  branch: string;
  /* Where its files can be read at its commit, as URL templates, if its docqet.yaml says. */
  source: { view: string | null; raw: string | null } | null;
  indexedAt: string;
  maturity: number | null;
  /* What its maturity would be with every outcome its capabilities' levels expect met: the levels alone. */
  declared: number | null;
  band: Level | null;
};

/* Projects that are shown together, as one product: those that declare the same product. */
export type Product = { id: string; name: string; projects: Project[] };

const LEVEL_ORDER: readonly Level[] = STABILITY_LEVEL_IDS;

/* A level's place in order, a draft before Prototype. */
const rank = (level: CapabilityLevel) => (level === null ? -1 : LEVEL_ORDER.indexOf(level));

/* The projects that contribute to a doc, each once, in order. */
export const docProjects = (doc: Doc) => [...new Set(doc.from.map((f) => f.project))];
export const areaName = (state: DocqetState, id: string) => find(state.areas, id)?.name ?? id;
export const projectName = (state: DocqetState, id: string) => find(state.projects, id)?.name ?? id;

/*
 * The projects chosen to show: all of them, unless the page is narrowed to
 * some. Any others in `projects` only lend what the chosen ones rely on, such
 * as a rule they follow, and are there to name and link it.
 */
export const projectsChosen = (state: DocqetState): Project[] =>
  state.showing.projects.length ? state.projects.filter((p) => state.showing.projects.includes(p.id)) : state.projects;

/* The area a feature names, if it's showing. */
export const areaOfFeature = (state: DocqetState, feature: Feature | undefined) => (feature?.area ? find(state.areas, feature.area) : undefined);

/* The area a capability's feature names, if any. */
export const areaOfCapability = (state: DocqetState, capability: Capability) =>
  areaOfFeature(state, capability.feature ? find(state.features, capability.feature) : undefined);

/* Capabilities by ID, in the order given, leaving out any not showing. */
export const capabilitiesById = (state: DocqetState, ids: string[]) => ids.flatMap((id) => find(state.capabilities, id) ?? []);

/*
 * The initiatives the scope leaves something of: every one through no
 * scope, only the one showing through one initiative, or else those with a
 * capability showing. Every initiative is still read whatever the scope, so
 * the scope can offer each.
 */
export function initiativesShowing(state: DocqetState): Initiative[] {
  const { initiative, areas, features, personas } = state.showing;
  if (!initiative && !areas.length && !features.length && !personas.length) return state.initiatives;
  if (initiative && initiative !== ANY_INITIATIVE && initiative !== NO_INITIATIVE) return state.initiatives.filter((i) => i.id === initiative);
  return state.initiatives.filter((i) => i.capabilities.some((id) => find(state.capabilities, id)));
}

/* The areas some capabilities' features name, each once, in the order the areas are listed. */
export function areasOf(state: DocqetState, capabilities: Capability[]): string[] {
  const ids = new Set(capabilities.flatMap((c) => areaOfCapability(state, c)?.id ?? []));
  return state.areas.filter((a) => ids.has(a.id)).map((a) => a.id);
}

/* Every capability in an area's features. */
export const areaCapabilities = (state: DocqetState, area: Area): Capability[] => capabilitiesById(state, area.capabilities);

/* Whether a doc is declared more than once, as combining found it: in two projects, or twice in one. */
export const duplicatesOf = (state: DocqetState, type: string, id: string) =>
  state.findings.filter((p) => p.type === "duplicate-id" && p.subject === `${type}:${id}`);

export function find<T extends { id: string }>(list: T[], id: string): T | undefined {
  return list.find((item) => item.id === id);
}

/* Where a rule applies: each capability that follows it, with the feature it's in, if any. */
export function ruleAppliesTo(state: DocqetState, rule: Rule): { capability: Capability; feature: Feature | null }[] {
  return rule.capabilities.flatMap((id) => {
    const capability = find(state.capabilities, id);
    if (!capability) return [];
    return [{ capability, feature: capability.feature ? (find(state.features, capability.feature) ?? null) : null }];
  });
}

/* The gaps that say a feature doesn't hold to a rule its area follows: those on its capabilities, but for drafts, which claim nothing. */
export function featureGapsOn(state: DocqetState, feature: Feature, rule: Rule): Gap[] {
  const on = feature.capabilities.flatMap((id) => find(state.capabilities, id) ?? []).filter((c) => c.stability);
  return gapsById(
    state,
    rule.gaps.filter((g) => on.some((c) => c.gaps.includes(g))),
  );
}

/* Where something is on the canvas: its cards or regions, and the rows in them, if any. */
export type Target = { items: string[]; row?: string };

/* Something the side panel can show and the map can be filtered to. */
export type Pick = { kind: "area" | "feature" | "capability" | "concept" | "persona"; id: string };

/* A card on the map: a feature, or a capability in no feature. */
export const featureCard = (feature: string) => `feature:${feature}`;
export const capabilityCard = (capability: string) => `capability:${capability}`;
/* An area's region on the map, or, with null, the region of what's in no area. */
export const areaGroup = (area: string | null) => (area === null ? "area:" : `area:${area}`);
/* A persona's card, above the areas. */
export const personaCard = (persona: string) => `persona:${persona}`;

/* The card a capability is on: its feature's, or its own when it's in no feature. */
export function cardsOf(state: DocqetState, capabilityId: string): string[] {
  const c = find(state.capabilities, capabilityId);
  if (!c) return [];
  const feature = c.feature ? find(state.features, c.feature) : undefined;
  return [feature ? featureCard(feature.id) : capabilityCard(c.id)];
}

const rowsOf = (capabilityIds: string[]) => capabilityIds.map((id) => `li[data-capability="${CSS.escape(id)}"]`).join(",");

/* Where a capability is on the canvas: its row in every card it's on. */
export function capabilityTarget(state: DocqetState, capabilityId: string): Target {
  return { items: cardsOf(state, capabilityId), row: rowsOf([capabilityId]) };
}

/* Where a feature is on the canvas: its card. */
export function featureTarget(state: DocqetState, featureId: string): Target {
  return { items: find(state.features, featureId) ? [featureCard(featureId)] : [] };
}

/* The features serving a persona, by ID: those with a capability that solves a problem they have, whoever uses it. */
export const featuresServing = (state: DocqetState, persona: Persona): string[] => {
  const ids = new Set(state.capabilities.flatMap((c) => (c.feature && c.personas.includes(persona.id) ? [c.feature] : [])));
  return state.features.filter((f) => ids.has(f.id)).map((f) => f.id);
};

/* The capabilities a concept or persona relates to: those that use the concept, or that the persona uses. */
const capabilitiesOf = (state: DocqetState, pick: Pick) =>
  (pick.kind === "persona" ? find(state.personas, pick.id) : find(state.concepts, pick.id))?.capabilities ?? [];

/* Where something the panel shows is on the canvas: an area's region, a feature's or capability's cards, a concept's capabilities' rows, or a persona's card and those of the capabilities they use. */
export function targetOf(state: DocqetState, pick: Pick): Target {
  if (pick.kind === "area") return { items: [areaGroup(pick.id)] };
  if (pick.kind === "feature") return featureTarget(state, pick.id);
  if (pick.kind === "capability") return capabilityTarget(state, pick.id);
  const users = capabilitiesOf(state, pick);
  const own = pick.kind === "persona" ? [personaCard(pick.id)] : [];
  return { items: [...own, ...new Set(users.flatMap((id) => cardsOf(state, id)))], row: rowsOf(users) };
}

/* Every doc of a pick's kind. */
export const pickList = (state: DocqetState, kind: Pick["kind"]): Doc[] =>
  ({ area: state.areas, feature: state.features, capability: state.capabilities, concept: state.concepts, persona: state.personas })[kind];

/* A pick's name, as the filter bar and back button say it. */
export function pickName(state: DocqetState, pick: Pick): string {
  return find<Doc>(pickList(state, pick.kind), pick.id)?.name ?? pick.id;
}

/*
 * Capabilities grouped by the feature they're in, features in the order
 * the server lists them, then those in no feature under null.
 */
export function byFeature(state: DocqetState, capabilityIds: string[]): { feature: Feature | null; capabilities: Capability[] }[] {
  const capabilities = capabilityIds.flatMap((id) => find(state.capabilities, id) ?? []);
  const groups = state.features
    .map((feature) => ({ feature: feature as Feature | null, capabilities: capabilities.filter((c) => c.feature === feature.id) }))
    .filter((g) => g.capabilities.length);
  const loose = capabilities.filter((c) => !c.feature);
  return loose.length ? [...groups, { feature: null, capabilities: loose }] : groups;
}

/* The concepts some capabilities use, each once, in the order they first come up. */
export function conceptsOf(state: DocqetState, capabilityIds: string[]): Concept[] {
  const ids = new Set(capabilityIds.flatMap((id) => find(state.capabilities, id)?.concepts ?? []));
  return [...ids].flatMap((id) => find(state.concepts, id) ?? []);
}

/* The entries some capabilities use, as each says, each once, in the order the product lists them. */
export function entriesOf(state: DocqetState, capabilities: Capability[]): Entry[] {
  const ids = new Set(capabilities.flatMap((c) => c.entries));
  return state.entries.filter((e) => ids.has(e.id));
}

/*
 * What something is within, outermost first, for a kind that can be within
 * another of its kind: a component's bigger components, or an entry's. Those
 * showing only, and a loop stops where it would come round again.
 */
export function withinOf<T extends { id: string; within: string | null }>(list: T[], id: string): T[] {
  const chain: T[] = [];
  const seen = new Set([id]);
  for (let at = find(list, find(list, id)?.within ?? ""); at && !seen.has(at.id); at = find(list, at.within ?? "")) {
    seen.add(at.id);
    chain.unshift(at);
  }
  return chain;
}

/* An entry and everything within it, at any depth, each once, however they're within each other. */
export function entryAndParts(state: DocqetState, entry: Entry): Entry[] {
  const seen = new Set<Entry>([entry]);
  for (const e of seen) for (const id of e.parts) seen.add(find(state.entries, id) ?? e);
  return [...seen];
}

/* The capabilities that use an entry or anything within it, at any depth, each once. */
export const entryCapabilities = (state: DocqetState, entry: Entry): Capability[] =>
  capabilitiesById(state, [...new Set(entryAndParts(state, entry).flatMap((e) => e.capabilities))]);

/* The concepts a feature's capabilities use. */
export const featureConcepts = (state: DocqetState, feature: Feature) => conceptsOf(state, feature.capabilities);

/*
 * What filtering leaves on the map: everything any of the picks covers. An
 * area covers its features' cards and every capability on them, a feature its
 * card, a capability the card it's on, a concept every capability
 * that uses it, and a persona every capability they use. Capabilities
 * on those cards that none covers are faded. Null when there's no filter.
 */
export type MapFilter = { capabilities: Set<string>; cards: Set<string> };

export function filterBy(state: DocqetState, picks: Pick[]): MapFilter | null {
  if (!picks.length) return null;
  const capabilities = new Set<string>();
  const cards = new Set<string>();
  const addCapability = (id: string) => {
    capabilities.add(id);
    for (const card of cardsOf(state, id)) cards.add(card);
  };
  for (const pick of picks) {
    if (pick.kind === "area") {
      const area = find(state.areas, pick.id);
      for (const id of area?.features ?? []) {
        cards.add(featureCard(id));
        for (const c of find(state.features, id)?.capabilities ?? []) capabilities.add(c);
      }
    } else if (pick.kind === "feature") {
      const feature = find(state.features, pick.id);
      if (feature) cards.add(featureCard(pick.id));
      for (const id of feature?.capabilities ?? []) capabilities.add(id);
    } else if (pick.kind === "capability") {
      addCapability(pick.id);
    } else {
      for (const id of capabilitiesOf(state, pick)) addCapability(id);
      if (pick.kind === "persona") cards.add(personaCard(pick.id));
    }
  }
  /* The people who use anything left on the map stay on it too. */
  for (const p of state.personas) if (p.capabilities.some((id) => capabilities.has(id))) cards.add(personaCard(p.id));
  return { capabilities, cards };
}

const levelIndex = (level: Level) => LEVEL_ORDER.indexOf(level);

/* Whether an expected outcome applies at a level: from its own level up, through `until` where it has one. A draft is expected to meet none. */
export const appliesAt = (outcome: ExpectedOutcome, level: CapabilityLevel) =>
  level !== null && levelIndex(outcome.level) <= levelIndex(level) && (!outcome.until || levelIndex(outcome.until) >= levelIndex(level));

/* The level after this one: Prototype after a draft, or null after GA. */
export const nextLevel = (level: CapabilityLevel): Level | null => LEVEL_ORDER[rank(level) + 1] ?? null;

/* Every outcome of a quality, in level order. */
export const outcomesOf = (quality: RubricQuality) => quality.levels.flatMap((l) => l.outcomes);

/* An expected outcome, with its quality, by its reference: `outcome:<quality>/<level>/<id>`. */
/*
 * A quality of the rubric as a doc. It's built into Docqet, so every project
 * has it without declaring it: it has no project, file or body. Its name is
 * the quality's, and its sentence the question it answers.
 */
export type QualityDoc = Doc & { quality: RubricQuality };

/*
 * An expected outcome as a doc, built in the same way. Its ID is its
 * reference less `outcome:`, as `security/alpha/only-allowed`, so it's
 * `outcome:security/alpha/only-allowed` wherever it's named. Its name is
 * what it expects, so it has no sentence besides.
 */
export type OutcomeDoc = Doc & { outcome: ExpectedOutcome; quality: RubricQuality };

/* An outcome's ID as a doc, from its reference. */
export const outcomeDocId = (ref: string) => ref.replace(/^outcome:/, "");

const builtIn = (id: string, name: string, description?: string): Doc => ({ id, project: "", file: "", name, description, body: "", from: [] });

/* The rubric's qualities and expected outcomes as docs, in its order. */
export function rubricDocs(rubric: Rubric | null): { qualities: QualityDoc[]; outcomes: OutcomeDoc[] } {
  const qualities = (rubric?.qualities ?? []).map((quality) => ({ ...builtIn(quality.id, quality.name, quality.question), quality }));
  const outcomes = (rubric?.qualities ?? []).flatMap((quality) =>
    outcomesOf(quality).map((outcome) => ({ ...builtIn(outcomeDocId(outcome.id), outcome.name, outcome.expectation), outcome, quality })),
  );
  return { qualities, outcomes };
}

export function expectedOutcome(rubric: Rubric | null, id: string): { outcome: ExpectedOutcome; quality: RubricQuality } | undefined {
  for (const quality of rubric?.qualities ?? []) {
    const outcome = outcomesOf(quality).find((o) => o.id === id);
    if (outcome) return { outcome, quality };
  }
}

/* ——— What's open ——— */

/*
 * What a gap, tradeoff or decision affects, each found: an expected outcome,
 * with its quality, or a rule. Anything that isn't there is left out.
 */
export type Affected = { kind: "outcome"; outcome: ExpectedOutcome; quality: RubricQuality } | { kind: "rule"; rule: Rule };

/*
 * An expected outcome a gap leaves unmet on a capability it counts on, whose
 * level expects it, with its quality; and, for the outcome worked out from
 * the rules the capability follows, `through`, those of them the gap says
 * don't hold there. Empty for an outcome the gap names itself.
 */
export type LeftUnmet = { capability: Capability; outcome: ExpectedOutcome; quality: RubricQuality; through: Rule[] };

/* A rule a capability follows that a gap says doesn't hold, with every gap that says so. */
export type Unheld = { rule: Rule; gaps: Gap[] };

export function affectedBy(state: DocqetState, item: { affects: string[] }): Affected[] {
  return item.affects.flatMap((ref): Affected[] => {
    if (ref.startsWith("outcome:")) {
      const named = expectedOutcome(state.rubric, ref);
      return named ? [{ kind: "outcome", ...named }] : [];
    }
    const { type, id } = refParts(ref);
    const rule = type === "rule" ? find(state.rules, id) : undefined;
    return rule ? [{ kind: "rule", rule }] : [];
  });
}

/* The concept a link names. */
export const conceptLinked = (state: DocqetState, link: string): Concept | undefined => find(state.concepts, link);

/*
 * Whether a capability holds to a rule it follows: not yet, when one of its
 * gaps names the rule; with evidence, when something verifies or implements
 * the rule; or on trust, when nothing says either way. Following a rule
 * claims it holds, so on trust is the usual standing, not a warning. A gap
 * wins over evidence, since a rule's evidence is about every capability that
 * follows it.
 */
export type RuleStanding = "gap" | "evidence" | "trust";

/* A technical gap under a capability: the gap, and the mechanism or component it's on. */
export type TechnicalGap = { gap: Gap; on: TechnicalDoc };

/*
 * What's still open about a capability: decisions nobody has made, its known
 * gaps, and the technical gaps of what it's built on. Evidence isn't among
 * them: what's declared holds unless a gap says otherwise. Tradeoffs aren't
 * open either: they're decided. What would make it more ready is its
 * steps, on its readiness.
 */
export type Open = { decisions: Decision[]; gaps: Gap[]; technical: TechnicalGap[] };

/* Gaps, tradeoffs or open decisions by ID, in the order given, leaving out any not showing. */
export const gapsById = (state: DocqetState, ids: string[]) => ids.flatMap((id) => find(state.gaps, id) ?? []);
export const tradeoffsById = (state: DocqetState, ids: string[]) => ids.flatMap((id) => find(state.tradeoffs, id) ?? []);
export const decisionsById = (state: DocqetState, ids: string[]) => ids.flatMap((id) => find(state.decisions, id) ?? []);

/* A mechanism or component by its `mechanism:<id>` or `component:<id>` reference. */
export function technicalDoc(state: DocqetState, ref: string): TechnicalDoc | undefined {
  const [kind, id] = [ref.slice(0, ref.indexOf(":")), ref.slice(ref.indexOf(":") + 1)];
  return find(kind === "mechanism" ? state.mechanisms : kind === "component" ? state.components : [], id);
}

/* What a capability is built on: the mechanisms and components that list it. */
export const builtOn = (state: DocqetState, capability: Capability) => capability.builtBy.flatMap((ref) => technicalDoc(state, ref) ?? []);

export const openCount = (open: Open) => open.decisions.length + open.gaps.length + open.technical.length;

/*
 * Where an expected outcome stands for a capability:
 *
 * - gap: a gap on it, or on what it's built on, affects the outcome, or,
 *   for the outcome worked out from the rules it follows,
 *   affects one of them
 * - tradeoff: a tradeoff on it, or on what it's built on, affects it: not met, by choice
 * - open: an open decision on it, or on what it's built on, affects it: whether to meet it isn't settled
 * - evidence: a mechanism or component it's built on says it meets it
 * - trust: nothing names it, so it counts as met on its level's word
 * - not-expected: its level doesn't expect it
 */
export type OutcomeStanding = {
  standing: "gap" | "tradeoff" | "open" | "evidence" | "trust" | "not-expected";
  gaps: Gap[];
  tradeoffs: Tradeoff[];
  decisions: Decision[];
  by: TechnicalDoc[];
  /* Only for the outcome worked out from the rules it follows: each of them a gap says doesn't hold. */
  unheld: Unheld[];
};

/*
 * What bears on an expected outcome across what's showing: each capability
 * whose level expects it, with where it stands there, those not met first,
 * then not met by choice, open, met with evidence and met on trust; the
 * gaps, tradeoffs and open decisions that affect it, and for the outcome
 * worked out from what capabilities follow, the gaps that leave it unmet;
 * and the mechanisms and components that meet it. A draft is expected to
 * meet nothing, so it's left out.
 */
export type OutcomeBearing = {
  expectedBy: { capability: Capability; standing: OutcomeStanding }[];
  gaps: Gap[];
  tradeoffs: Tradeoff[];
  decisions: Decision[];
  metBy: TechnicalDoc[];
};

const STANDING_ORDER: OutcomeStanding["standing"][] = ["gap", "tradeoff", "open", "evidence", "trust", "not-expected"];

export function outcomeBearing(state: DocqetState, outcome: ExpectedOutcome): OutcomeBearing {
  const ref = outcome.id;
  const names = (x: { affects: string[] }) => x.affects.includes(ref);
  return {
    expectedBy: state.capabilities
      .flatMap((capability) => {
        const standing = capability.outcomes[ref];
        return standing && standing.standing !== "not-expected" ? [{ capability, standing }] : [];
      })
      .sort((a, b) => STANDING_ORDER.indexOf(a.standing.standing) - STANDING_ORDER.indexOf(b.standing.standing)),
    /* The outcome worked out from what capabilities follow is named by none, so its gaps are those that leave it unmet. */
    gaps: state.gaps.filter((g) => names(g) || g.unmet.some((u) => u.outcome.id === ref)),
    tradeoffs: state.tradeoffs.filter(names),
    decisions: state.decisions.filter(names),
    metBy: [...state.mechanisms, ...state.components].filter((t) => t.meets.includes(ref)),
  };
}

/* Whether leaving it open is acceptable, by the third of the scale its risk falls in, worst first. */
export const VERDICTS = ["unacceptable", "tolerable", "acceptable"] as const;
export type Verdict = (typeof VERDICTS)[number];
/* In thirds. */
export const VERDICT_FROM: Record<Verdict, number> = { unacceptable: 67, tolerable: 33, acceptable: 0 };
export const verdictOf = (score: number): Verdict =>
  score >= VERDICT_FROM.unacceptable ? "unacceptable" : score >= VERDICT_FROM.tolerable ? "tolerable" : "acceptable";

/* Each rating's factor in a risk, and what they multiply to, on 0 to 100, unrounded. */
export type RiskFactors = { impact: number; likelihood: number; reach: number; score: number };

/*
 * What's at stake in leaving a gap, or a rated decision, open: what it could
 * do, from its ratings alone, impact × likelihood × reach on 0 to 100, the
 * same on every capability it's on. No capability's level changes it.
 */
export type Risk = {
  impact: Impact;
  likelihood: Likelihood;
  reach: Reach;
  /* What its ratings multiply to, rounded. */
  score: number;
  verdict: Verdict;
  factors: RiskFactors;
  /* Every capability showing it counts on, and how many of all it counts on are started, the only ones that count toward exposure. */
  on: Capability[];
  started: number;
};

/*
 * What a risk or an exposure puts at stake, as a share from 0 to 1: its score
 * squared, so the worst weigh most, a score above 99.5 counting as 99.5 so
 * nothing ever puts all of it at stake. A score of 50 puts a quarter at
 * stake, and one of 100 puts 99%.
 */
export const atStakeOf = (score: number) => (Math.min(Math.max(score, 0), 99.5) / 100) ** 2;

/* ——— Readiness ——— */

/*
 * Something that would raise a readiness, and by how much, as the server
 * works it out: promoting a capability to its next level, or every
 * capability in a feature (`feature`) or an area (`area`) to its own next
 * level, which raises maturity, or closing a gap or answering a decision,
 * which gives back the outcomes it leaves unmet and, where it's rated, lowers
 * exposure, or closing or answering several of a
 * feature's or an area's at once, each of them in `steps`, worked out as
 * if they were all done together. `capabilities` is where it changes
 * something among those counted: for a promotion of several, those promoted. Readiness, maturity and exposure are what they'd be after it,
 * unrounded, and `gain` how much readiness it adds. `band` is the quarter
 * readiness would move into, or null when it stays in the same one. It's
 * what could be done, not what has to be.
 */
export type Step = {
  kind: "promote" | "promote-feature" | "promote-area" | "close" | "answer" | "close-several" | "answer-several";
  capability: Capability | null;
  from: Level | null;
  to: Level | null;
  feature: Feature | null;
  area: Area | null;
  gap: Gap | null;
  decision: Decision | null;
  /* Closing or answering several: each of them on its own. Empty for the others. */
  steps: Step[];
  capabilities: Capability[];
  readiness: number;
  maturity: number;
  exposure: number;
  gain: number;
  band: (typeof READINESS_BANDS)[number] | null;
};

/*
 * Somewhere a readiness could rise, as the server works it out, one level
 * below what the readiness is of: an area, feature or capability among
 * those counted, a gap or decision spanning more than one of them, or, for
 * a capability, one step. `steps` is what would raise readiness there,
 * most first, each kind rolled up into one: an area's or a feature's gaps
 * closed together, its decisions answered together and its capabilities
 * promoted together, where there's more than one of a kind. A gap,
 * decision or promotion part has its one step.
 */
export type Part = {
  kind: "area" | "feature" | "capability" | "gap" | "decision" | "promotion";
  area: Area | null;
  feature: Feature | null;
  capability: Capability | null;
  capabilities: Capability[];
  steps: Step[];
};

/* The gaps that show on a capability: its own, and those of the mechanisms and components it's built on. */
export const gapsOn = (state: DocqetState, capability: Capability) => [
  ...gapsById(state, capability.gaps),
  ...builtOn(state, capability).flatMap((on) => gapsById(state, on.gaps)),
];

/*
 * The readiness of some capabilities, as of a feature, area, persona or
 * project: a recommendation, 0 to 100, for people to judge by. It's 100 less
 * what's missing, in three parts, each in points and averaged across the
 * started capabilities: short of GA, outcomes left unmet and what's at
 * stake. Each capability's is what it earns × (1 − its share at stake), and
 * this is their average. With it, what drags it most, how many are started,
 * the drafts, not started, which never count, and its steps, what would raise
 * it, most first. Nothing started, it's null.
 */
export type Readiness = {
  percent: number | null;
  /* The quarter it falls in, as the server says, or null with nothing started. */
  band: (typeof READINESS_BANDS)[number] | null;
  /* What they earn of their levels, each less the expected outcomes a gap or decision leaves unmet, and what their levels alone would give, unrounded. */
  maturity: number | null;
  declared: number | null;
  /*
   * What's missing from 100, in points, unrounded, adding up to 100 less the
   * readiness: short of GA, the average of 100 less what each level
   * declares; outcomes unmet, the average of what each declares less what it
   * earns; and at stake, the average of what each earns × its share at stake.
   * Null with nothing started.
   */
  levelsToGo: number | null;
  outcomesUnmet: number | null;
  atStake: number | null;
  /* How many of the outcomes their levels expect the gaps and open decisions leave unmet, each capability's counted, by the level that first expects each outcome. */
  unmet: Record<Level, number>;
  /* What drags it down most, or null with nothing missing. */
  drag: Drag | null;
  exposure: Exposure;
  /* Each capability's level, null for a draft: what its maturity is worked out from. */
  levels: CapabilityLevel[];
  /* Every gap on them, their own and those of what they're built on, each scored on them: what the exposure is worked out from. */
  gaps: RiskAcross<Gap>;
  /* How the open decisions on them spread across the verdicts, each by its risk where it's on a started one of them, and how many aren't rated. */
  decisions: DecisionSpread;
  started: number;
  notStarted: Capability[];
  steps: Step[];
  /* Where it could rise, one level below what it's of, by how far, most first. */
  parts: Part[];
};

/*
 * What drags a readiness down most: the largest of its three parts, `points`
 * its size, and within it the capability (for short of GA), gap or decision
 * (for outcomes unmet or at stake) that would give back most on its own, with
 * how much readiness, `givesBack`. For short of GA, that's the capability
 * reaching GA with what's open on it still open. Any of the three may be null
 * when nothing in the part would give anything back.
 */
export type Drag = {
  part: DragPart;
  points: number;
  capability: Capability | null;
  gap: Gap | null;
  decision: Decision | null;
  givesBack: number;
};

export type DragPart = "levels-to-go" | "outcomes-unmet" | "at-stake";

/* How some open decisions spread: how many rated ones fall in each verdict, and how many aren't rated, which have no risk. */
export type DecisionSpread = { counts: Record<Verdict, number>; unrated: number };

/* How many open decisions are rated, so count in exposure. */
export const ratedDecisions = (d: DecisionSpread) => VERDICTS.reduce((n, v) => n + d.counts[v], 0);

/*
 * Whether some capabilities are exposed to anything: started, with a gap or a
 * rated decision on them. Unrated decisions never count.
 */
export const isExposed = (exposure: Exposure, gaps: RiskAcross<unknown>, decisions: DecisionSpread) =>
  exposure.score !== null && exposure.band !== null && (gaps.items.length > 0 || ratedDecisions(decisions) > 0);

/* How many it's worked out from: the started ones. */
export const startedOf = (r: Readiness) => r.started;

/* Readiness's quarters, named for what they recommend, from the lowest. What each recommends is in the guide, as `readiness-band/<name>`. */
export const READINESS_BANDS = [
  { from: 0, name: "Unready" },
  { from: 25, name: "Partial" },
  { from: 50, name: "Viable" },
  { from: 75, name: "Ready" },
] as const;

/* The quarter a readiness falls in, or null with nothing started. */
export const readinessBand = (r: Readiness) => r.band;

/* In the Ready quarter, below it, or null with nothing started. */
export const isReady = (r: Readiness): boolean | null => (r.band === null ? null : r.band.name === "Ready");

/* Readiness from 0 to 1, for putting the least ready first; null with nothing started. */
export const readyShare = (r: Readiness) => (r.percent === null ? null : r.percent / 100);

/*
 * What's at stake across some gaps, as in a capability, feature,
 * area, persona or component: each one's risk and its score and verdict
 * there, its risk's where it shows on a started one of them, and 0 where it
 * doesn't, riskiest first; the highest of those, and its verdict; and how
 * many fall in each verdict. Its score is null with no gaps.
 */
export type RiskAcross<T> = {
  score: number | null;
  verdict: Verdict | null;
  items: { item: T; risk: Risk; score: number; verdict: Verdict }[];
  /* How many fall in each verdict. */
  counts: Record<Verdict, number>;
};

/*
 * Exposure's bands, from the lowest: the verdicts, on the same scale as a
 * gap's risk, so one capability with one gap open is in that gap's verdict.
 * Exposure is aggregated risk: how much the gaps and rated decisions still
 * open on some capabilities put at stake together, a score like risk's, as
 * the server works it out, its band from its score alone. It isn't their
 * stability: that's declared, and says how much people can depend on them.
 * What each verdict says is in the guide, as `verdict/<id>`.
 */
export const RISK_BANDS = [
  { id: "acceptable", from: 0, name: "Acceptable" },
  { id: "tolerable", from: 33, name: "Tolerable" },
  { id: "unacceptable", from: 67, name: "Unacceptable" },
] as const satisfies readonly { id: Verdict; from: number; name: string }[];
export type RiskBand = (typeof RISK_BANDS)[number];

/* The band a score falls in, from its rounded value, as the server bands an exposure. */
export const riskBandOf = (score: number): RiskBand => [...RISK_BANDS].reverse().find((b) => Math.round(score) >= b.from) ?? RISK_BANDS[0];

export type Exposure = {
  /* Unrounded, 0 to 100, on risk's scale; null with nothing started. */
  score: number | null;
  capabilities: number;
  band: RiskBand | null;
  unacceptable: boolean;
  /* What each started capability is exposed to, those adding most first: one with nothing open on it isn't listed. */
  exposedTo: ExposedTo[];
};

/*
 * What one started capability is exposed to, as the server works it out:
 * every gap and rated decision open on it, riskiest first; its share at
 * stake, `share`, 0 to 1, led by the riskiest, whose verdict is its band, with
 * every one taking its share of what's left of that band; its exposure,
 * `score`, that share back on risk's scale; and what its level declares,
 * `declared` (15, 35, 60 or 100), which weighs its share among others in a
 * roll-up's exposure, so risk counts for more on more stable work.
 */
export type ExposedTo = {
  capability: Capability;
  open: OpenOn[];
  score: number;
  declared: number;
  share: number;
};

/* One gap or rated decision on a capability, the other null, with its score, unrounded, the same wherever it shows. */
export type OpenOn = {
  gap: Gap | null;
  decision: Decision | null;
  score: number;
};

/* An exposure's score as written: a whole number, as a risk's is. */
export const exposureScore = (score: number) => Math.round(score);

/* What's at stake, given as a percentage, 0 to 100, as written: under 1% but above none reads <1%. */
export const atStakePercent = (share: number) => (share > 0 && share < 0.5 ? "<1%" : `${Math.round(share)}%`);

/* A risk score as written. */
export const riskScore = (score: number) => String(score);

/* An impact's place, worst first. */
export const impactRank = (impact: Impact) => IMPACTS.indexOf(impact);

/* Riskiest first: by score, then by how many started capabilities it counts on, most first. */
export const byRisk = (a: Risk, b: Risk): number => b.score - a.score || b.started - a.started;

/* Items in order of their risk, riskiest first, keeping the given order among equals. `of` says which gap each is. */
export function inRiskOrder<T>(items: T[], of: (item: T) => Gap): T[] {
  return [...items].sort((a, b) => byRisk(of(a).risk, of(b).risk));
}

/* ——— Detail pages ——— */

/* What a detail page can show: a doc of the product, a mechanism or component, or every gap and tradeoff at once. */
export type PageAt = Pick | { kind: TechnicalKind | "problem" | "initiative" | "entry"; id: string } | { kind: "gaps"; id: "" };

/* A doc's page, such as a capability's, reached from here, so on a doc's page it nests under it; or the Gaps page. */
export function pageHref(pick: PageAt, section?: string): string {
  return pick.kind === "gaps" ? sectionHref("gaps") : docHref(pick.kind, pick.id, null, section);
}

/*
 * The map, showing the same product and projects as this page. Given
 * something on the map, it opens with that in the side panel and in view, as
 * `/map?show=<kind>:<id>`.
 */
export const mapHref = (at?: Pick): string => sectionHref("map", { show: at ? `${at.kind}:${at.id}` : null });

const PICK_KINDS: Pick["kind"][] = ["area", "feature", "capability", "concept", "persona"];

/* What the map's address asks it to open, from a detail page's way back. */
export function shownInUrl(): Pick | null {
  const show = new URLSearchParams(window.location.search).get("show") ?? "";
  const at = show.indexOf(":");
  const kind = show.slice(0, at) as Pick["kind"];
  return at > 0 && PICK_KINDS.includes(kind) ? { kind, id: show.slice(at + 1) } : null;
}

/*
 * Gaps, tradeoffs or decisions grouped by what they're on, in the order they
 * come, so a list in risk order gives groups with the riskiest first. One on
 * several docs falls in each of their groups.
 */
export function byOn<T extends { on: string[] }>(items: T[]): { type: string; id: string; items: T[] }[] {
  const groups = new Map<string, { type: string; id: string; items: T[] }>();
  for (const item of items)
    for (const ref of item.on) {
      if (!groups.has(ref)) groups.set(ref, { ...refParts(ref), items: [] });
      groups.get(ref)!.items.push(item);
    }
  return [...groups.values()];
}
