// docqet:implements capability:choose-what-the-map-shows component:map-page
import type { Anchor } from "./components/Canvas";
import {
  capabilitiesById,
  capabilityCard,
  entriesOf,
  entryCapabilities,
  featureCard,
  featuresServing,
  find,
  personaCard,
  projectsChosen,
  type Doc,
  type DocqetState,
  type Pick,
  type Target,
  targetOf,
} from "../../state";

/*
 * What the map can show, and how each kind relates to the others: one place
 * for the menu that picks them, the lines drawn between cards, the cards
 * dimmed for having none, and the peek.
 */

/* Every kind of doc the map can show, in the order it lays them out, top to bottom. */
export const MAP_KINDS = ["persona", "problem", "initiative", "area", "feature", "capability", "rule", "concept", "entry", "component", "mechanism"] as const;
export type MapKind = (typeof MAP_KINDS)[number];

/* The kinds the reader can show. Areas aren't among them: they're how the map is grouped, never cards of their own. */
export const SHOWABLE: MapKind[] = MAP_KINDS.filter((k) => k !== "area");

/* Something on the map: any kind it can show. `Pick` is those the map can be filtered to. */
export type MapPick = { kind: MapKind; id: string };

export type Layer = "problem" | "product" | "technical";

/*
 * One way a kind relates to another, read from its own side, such as a
 * persona's "Problems they have", and as a verb on a line from it, "has".
 * `of` lists the IDs at the other end.
 */
export type Relationship = { id: string; label: string; verb: string; target: MapKind; of: (state: DocqetState, id: string) => string[] };

type KindInfo = { one: string; many: string; layer: Layer; list: (state: DocqetState) => Doc[]; relationships: Relationship[] };

/* The docs of a list that name `id` in a field, by ID. */
const naming = <T extends Doc>(list: T[], field: (doc: T) => (string | null)[], id: string) => list.filter((d) => field(d).includes(id)).map((d) => d.id);

/*
 * Each kind: what it's called, its layer, its docs, and how it relates to
 * the others. Within is left out: a feature's capabilities are rows on its
 * card, and an area's features sit in its region. So is what a mechanism
 * applies to, since that's every capability.
 */
export const KINDS: Record<MapKind, KindInfo> = {
  persona: {
    one: "Persona",
    many: "Personas",
    layer: "problem",
    list: (s) => s.personas,
    relationships: [
      { id: "problems", label: "Problems they have", verb: "has", target: "problem", of: (s, id) => find(s.personas, id)?.problems ?? [] },
      { id: "capabilities", label: "Capabilities they use", verb: "uses", target: "capability", of: (s, id) => find(s.personas, id)?.capabilities ?? [] },
      { id: "features", label: "Features they use", verb: "uses", target: "feature", of: (s, id) => find(s.personas, id)?.features ?? [] },
      {
        id: "servedByCapabilities",
        label: "Capabilities that serve them",
        verb: "is served by",
        target: "capability",
        of: (s, id) => naming(s.capabilities, (c) => c.personas, id),
      },
      {
        id: "servedByFeatures",
        label: "Features that serve them",
        verb: "is served by",
        target: "feature",
        of: (s, id) => {
          const p = find(s.personas, id);
          return p ? featuresServing(s, p) : [];
        },
      },
      { id: "initiatives", label: "Initiatives for them", verb: "is the aim of", target: "initiative", of: (s, id) => find(s.personas, id)?.initiatives ?? [] },
    ],
  },
  problem: {
    one: "Problem",
    many: "Problems",
    layer: "problem",
    list: (s) => s.problems,
    relationships: [
      { id: "personas", label: "Personas who have it", verb: "is felt by", target: "persona", of: (s, id) => find(s.problems, id)?.personas ?? [] },
      {
        id: "features",
        label: "Features that solve it",
        verb: "is solved by",
        target: "feature",
        of: (s, id) => find(s.problems, id)?.features.map((f) => f.feature) ?? [],
      },
      {
        id: "capabilities",
        label: "Capabilities that solve it",
        verb: "is solved by",
        target: "capability",
        of: (s, id) => find(s.problems, id)?.capabilities ?? [],
      },
    ],
  },
  initiative: {
    one: "Initiative",
    many: "Initiatives",
    layer: "product",
    list: (s) => s.initiatives,
    relationships: [
      { id: "personas", label: "Personas it's for", verb: "is for", target: "persona", of: (s, id) => find(s.initiatives, id)?.personas ?? [] },
      { id: "features", label: "Features in it", verb: "includes", target: "feature", of: (s, id) => find(s.initiatives, id)?.features ?? [] },
      { id: "capabilities", label: "Capabilities in it", verb: "includes", target: "capability", of: (s, id) => find(s.initiatives, id)?.capabilities ?? [] },
      {
        id: "entries",
        label: "Entries its capabilities use",
        verb: "uses",
        target: "entry",
        of: (s, id) => entriesOf(s, capabilitiesById(s, find(s.initiatives, id)?.capabilities ?? [])).map((e) => e.id),
      },
    ],
  },
  area: { one: "Area", many: "Areas", layer: "product", list: (s) => s.areas, relationships: [] },
  feature: {
    one: "Feature",
    many: "Features",
    layer: "product",
    list: (s) => s.features,
    relationships: [
      {
        id: "problems",
        label: "Problems it solves",
        verb: "solves",
        target: "problem",
        of: (s, id) => find(s.features, id)?.solves.map((c) => c.problem) ?? [],
      },
      { id: "personas", label: "Personas who use it", verb: "is used by", target: "persona", of: (s, id) => naming(s.personas, (p) => p.features, id) },
      {
        id: "serves",
        label: "Personas it serves",
        verb: "serves",
        target: "persona",
        of: (s, id) => naming(s.personas, (p) => featuresServing(s, p), id),
      },
      { id: "initiatives", label: "Initiatives it's in", verb: "is in", target: "initiative", of: (s, id) => naming(s.initiatives, (i) => i.features, id) },
    ],
  },
  capability: {
    one: "Capability",
    many: "Capabilities",
    layer: "product",
    list: (s) => s.capabilities,
    relationships: [
      { id: "problems", label: "Problems it solves", verb: "solves", target: "problem", of: (s, id) => find(s.capabilities, id)?.solves ?? [] },
      { id: "usedBy", label: "Personas who use it", verb: "is used by", target: "persona", of: (s, id) => find(s.capabilities, id)?.usedBy ?? [] },
      { id: "personas", label: "Personas it serves", verb: "serves", target: "persona", of: (s, id) => find(s.capabilities, id)?.personas ?? [] },
      { id: "rules", label: "Rules it follows", verb: "follows", target: "rule", of: (s, id) => find(s.capabilities, id)?.rules ?? [] },
      { id: "concepts", label: "Concepts it uses", verb: "uses", target: "concept", of: (s, id) => find(s.capabilities, id)?.concepts ?? [] },
      { id: "entries", label: "Entries it uses", verb: "uses", target: "entry", of: (s, id) => find(s.capabilities, id)?.entries ?? [] },
      { id: "initiatives", label: "Initiatives it's in", verb: "is in", target: "initiative", of: (s, id) => find(s.capabilities, id)?.initiatives ?? [] },
      {
        id: "components",
        label: "Components that serve it",
        verb: "is built by",
        target: "component",
        of: (s, id) => naming(s.components, (c) => c.capabilities, id),
      },
    ],
  },
  rule: {
    one: "Rule",
    many: "Rules",
    layer: "product",
    list: (s) => s.rules,
    relationships: [
      {
        id: "capabilities",
        label: "Capabilities that follow it",
        verb: "is followed by",
        target: "capability",
        of: (s, id) => find(s.rules, id)?.capabilities ?? [],
      },
      { id: "concepts", label: "Concepts it uses", verb: "uses", target: "concept", of: (s, id) => find(s.rules, id)?.concepts ?? [] },
      {
        id: "mechanisms",
        label: "Mechanisms that follow it",
        verb: "is followed by",
        target: "mechanism",
        of: (s, id) => find(s.rules, id)?.mechanisms ?? [],
      },
      {
        id: "components",
        label: "Components that follow it",
        verb: "is followed by",
        target: "component",
        of: (s, id) => find(s.rules, id)?.components ?? [],
      },
    ],
  },
  concept: {
    one: "Concept",
    many: "Concepts",
    layer: "product",
    list: (s) => s.concepts,
    relationships: [
      {
        id: "capabilities",
        label: "Capabilities that use it",
        verb: "is used by",
        target: "capability",
        of: (s, id) => find(s.concepts, id)?.capabilities ?? [],
      },
      { id: "rules", label: "Rules that use it", verb: "is used by", target: "rule", of: (s, id) => find(s.concepts, id)?.rules ?? [] },
      {
        id: "confused",
        label: "Concepts it's confused with",
        verb: "is confused with",
        target: "concept",
        of: (s, id) => (find(s.concepts, id)?.confusedWith ?? []).flatMap((c) => (c.concept ? [c.concept] : [])),
      },
      {
        id: "entries",
        label: "Entries of its kind",
        verb: "has an example in",
        target: "entry",
        of: (s, id) => find(s.concepts, id)?.entries ?? [],
      },
    ],
  },
  entry: {
    one: "Entry",
    many: "Entries",
    layer: "product",
    list: (s) => s.entries,
    relationships: [
      {
        id: "capabilities",
        label: "Capabilities that use it",
        verb: "is used by",
        target: "capability",
        of: (s, id) => find(s.entries, id)?.capabilities ?? [],
      },
      {
        id: "is",
        label: "The concept it's an example of",
        verb: "is an example of",
        target: "concept",
        of: (s, id) => {
          const is = find(s.entries, id)?.is;
          return is ? [is] : [];
        },
      },
      {
        id: "within",
        label: "The entry it's within",
        verb: "is within",
        target: "entry",
        of: (s, id) => {
          const within = find(s.entries, id)?.within;
          return within ? [within] : [];
        },
      },
      { id: "parts", label: "Entries within it", verb: "holds", target: "entry", of: (s, id) => find(s.entries, id)?.parts ?? [] },
      {
        id: "initiatives",
        label: "Initiatives that use it",
        verb: "is used in",
        target: "initiative",
        of: (s, id) => {
          const entry = find(s.entries, id);
          return entry ? [...new Set(entryCapabilities(s, entry).flatMap((c) => c.initiatives))] : [];
        },
      },
    ],
  },
  component: {
    one: "Component",
    many: "Components",
    layer: "technical",
    list: (s) => s.components,
    relationships: [
      { id: "capabilities", label: "Capabilities it serves", verb: "serves", target: "capability", of: (s, id) => find(s.components, id)?.capabilities ?? [] },
      { id: "rules", label: "Rules it follows", verb: "follows", target: "rule", of: (s, id) => find(s.components, id)?.rules ?? [] },
      {
        id: "within",
        label: "The component it's within",
        verb: "is within",
        target: "component",
        of: (s, id) => {
          const within = find(s.components, id)?.within;
          return within ? [within] : [];
        },
      },
      { id: "parts", label: "Its parts", verb: "holds", target: "component", of: (s, id) => find(s.components, id)?.parts ?? [] },
    ],
  },
  mechanism: {
    one: "Mechanism",
    many: "Mechanisms",
    layer: "technical",
    list: (s) => s.mechanisms,
    relationships: [{ id: "rules", label: "Rules it follows", verb: "follows", target: "rule", of: (s, id) => find(s.mechanisms, id)?.rules ?? [] }],
  },
};

export const LAYERS: { id: Layer; name: string }[] = [
  { id: "problem", name: "Problem space" },
  { id: "product", name: "Product" },
  { id: "technical", name: "Technical" },
];

/* A kind's relationship, by its ID, or null if it has none by that ID. */
export const relationshipOf = (kind: MapKind, id: string | null): Relationship | null =>
  id === null ? null : (KINDS[kind].relationships.find((r) => r.id === id) ?? null);

/*
 * What the map shows: each kind showing, with the one relationship it draws
 * lines for, or null for none. A kind left out isn't on the map.
 */
export type Shown = Partial<Record<MapKind, string | null>>;

/* A layer's kinds to offer: every one, less entries while the product has none, since they're optional. */
export const offeredKinds = (state: DocqetState, layer: Layer): MapKind[] =>
  SHOWABLE.filter((k) => KINDS[k].layer === layer && (k !== "entry" || state.entries.length > 0));

/* The kinds showing, in the map's order. */
export const kindsIn = (shown: Shown): MapKind[] => SHOWABLE.filter((k) => k in shown);

/* A question the map can answer, as the kinds and relationships that answer it. */
export type Preset = { id: string; question: string; shown: Shown };

export const PRESETS: Preset[] = [
  {
    id: "fit",
    question: "How does it all fit together?",
    shown: { persona: "capabilities", feature: null, capability: "usedBy" },
  },
  { id: "problems", question: "Who has which problems?", shown: { persona: "problems", problem: "personas" } },
  { id: "solved", question: "Which features solve which problems?", shown: { problem: "features", feature: "problems" } },
  {
    id: "uses",
    question: "What does each persona use?",
    shown: { persona: "features", feature: "personas", capability: "usedBy" },
  },
  {
    id: "rules",
    question: "Which rules does each capability follow?",
    shown: { feature: null, capability: "rules", rule: "capabilities", concept: "rules" },
  },
  { id: "words", question: "What words does the domain use?", shown: { feature: null, capability: "concepts", concept: "capabilities" } },
  {
    id: "initiatives",
    question: "What's in each initiative?",
    shown: { persona: "initiatives", initiative: "capabilities", feature: null, capability: "initiatives" },
  },
  {
    id: "built",
    question: "How is it built?",
    shown: { feature: null, capability: "components", component: "capabilities" },
  },
];

export const DEFAULT_PRESET = PRESETS[0];

/* The preset a choice is, or null for one of the reader's own. */
export function presetOf(shown: Shown): Preset | null {
  const kinds = kindsIn(shown);
  return PRESETS.find((p) => kindsIn(p.shown).join() === kinds.join() && kinds.every((k) => (p.shown[k] ?? null) === (shown[k] ?? null))) ?? null;
}

/*
 * What the map shows, as its address says it, `kinds=persona:problems,problem`:
 * each kind, with the relationship it draws after a colon, if any. Kinds and
 * relationships it doesn't know are left out. Null when it says nothing, so
 * the map shows the default.
 */
export function shownIn(search: string): Shown | null {
  const raw = new URLSearchParams(search).get("kinds");
  if (raw === null) return null;
  const shown: Shown = {};
  for (const part of raw.split(",")) {
    const [kind, relation = null] = part.split(":") as [MapKind, string?];
    if (!SHOWABLE.includes(kind)) continue;
    shown[kind] = relationOrNull(kind, relation);
  }
  return shown;
}
const relationOrNull = (kind: MapKind, id: string | null | undefined) => relationshipOf(kind, id ?? null)?.id ?? null;

/* A choice as the address says it. */
export const kindsParam = (shown: Shown): string =>
  kindsIn(shown)
    .map((k) => (shown[k] ? `${k}:${shown[k]}` : k))
    .join(",");

/*
 * Turning a kind on or off, or choosing what it draws. Choosing a
 * relationship to a kind that isn't showing shows that kind too.
 */
export function withKind(shown: Shown, kind: MapKind, on: boolean): Shown {
  const next = { ...shown };
  if (on) next[kind] = next[kind] ?? null;
  else delete next[kind];
  return next;
}

export function withRelationship(shown: Shown, kind: MapKind, relation: string | null): Shown {
  const next = { ...shown, [kind]: relationOrNull(kind, relation) };
  const target = relationshipOf(kind, relation)?.target;
  if (target && !(target in next)) next[target] = null;
  return next;
}

/*
 * How the map groups features and capabilities into regions: by the area
 * each is in, by the project that defines it, by the initiative it's part
 * of, or not at all. Each card is in one region: what several projects
 * define, or what's part of several initiatives, has a region of its own.
 */
export type Group = "area" | "project" | "initiative" | "none";

export const GROUPS: { id: Group; name: string; label: string }[] = [
  { id: "area", name: "Area", label: "By area" },
  { id: "project", name: "Project", label: "By project" },
  { id: "initiative", name: "Initiative", label: "By initiative" },
  { id: "none", name: "None", label: "Ungrouped" },
];

/* The groupings that mean something here: by project only while several are showing, and by initiative only while there are any. */
export const groupsFor = (state: DocqetState) =>
  GROUPS.filter((g) => (g.id !== "project" || projectsChosen(state).length > 1) && (g.id !== "initiative" || state.initiatives.length > 0));

/* How the map is grouped, as its address says it, `group=project`: by area when it says nothing, or names a grouping that means nothing here. */
export function groupIn(search: string, state: DocqetState): Group {
  const raw = new URLSearchParams(search).get("group");
  return groupsFor(state).find((g) => g.id === raw)?.id ?? "area";
}

/*
 * How capabilities stack with their features: as rows on each feature's
 * card, or as cards of their own in a region for each feature. It only
 * means something while both are showing.
 */
export type Stack = "rows" | "cards";

/* How capabilities stack, as the address says it, `stack=cards`: as rows when it says nothing. */
export const stackIn = (search: string): Stack => (new URLSearchParams(search).get("stack") === "cards" ? "cards" : "rows");

/* Whether capabilities are cards in their features' regions: stacked so, with features and capabilities both showing. */
export const stacksCards = (shown: Shown, stack: Stack) => stack === "cards" && "feature" in shown && "capability" in shown;

/* A component's parts that are showing: with any, it's a region holding them on the map, rather than a card. */
export const partsOf = (state: DocqetState, id: string): string[] => (find(state.components, id)?.parts ?? []).filter((p) => find(state.components, p));

/* Whether a doc is one the map is showing. */
const isShowing = (state: DocqetState, kind: MapKind, id: string) => KINDS[kind].list(state).some((d) => d.id === id);

/* The other ends of a doc's relationship that are showing, by ID. */
export function endsOf(state: DocqetState, at: MapPick, relation: Relationship): string[] {
  return [...new Set(relation.of(state, at.id))].filter((id) => isShowing(state, relation.target, id));
}

/*
 * Where something is on the canvas: its card, or, for a capability on a
 * feature's card, its row there, or for a component with parts, its region.
 * Null for an area, which only groups, and for a kind that isn't showing.
 */
export function anchorOf(state: DocqetState, shown: Shown, at: MapPick, stack: Stack): Anchor | null {
  if (!(at.kind in shown) || at.kind === "area") return null;
  if (at.kind === "capability") {
    const feature = find(state.capabilities, at.id)?.feature;
    if ("feature" in shown && !stacksCards(shown, stack) && feature && find(state.features, feature)) return { item: featureCard(feature), row: at.id };
    return { item: capabilityCard(at.id) };
  }
  return { item: cardOf(at) };
}

/* A card's ID on the canvas: its kind and its ID, as `persona:sam`. */
export const cardOf = (at: MapPick) => (at.kind === "persona" ? personaCard(at.id) : at.kind === "feature" ? featureCard(at.id) : `${at.kind}:${at.id}`);

/* What a card or row on the canvas is, from its card's ID and its row, if any. */
export function pickAt(anchor: Anchor): MapPick | null {
  if (anchor.row) return { kind: "capability", id: anchor.row };
  const at = anchor.item.indexOf(":");
  const kind = anchor.item.slice(0, at) as MapKind;
  return at > 0 && (MAP_KINDS as readonly string[]).includes(kind) ? { kind, id: anchor.item.slice(at + 1) } : null;
}

/* The kinds the map can be filtered to, from the peek. */
const FILTERABLE: Pick["kind"][] = ["area", "feature", "capability", "concept", "persona"];
export const filterable = (at: MapPick): at is Pick => (FILTERABLE as string[]).includes(at.kind);

/* Where something is on the canvas, to bring it into view. */
export function mapTarget(state: DocqetState, shown: Shown, at: MapPick, stack: Stack): Target {
  if (filterable(at) && (at.kind === "area" || at.kind === "persona")) return targetOf(state, at);
  const anchor = anchorOf(state, shown, at, stack);
  if (anchor) return { items: [anchor.item], row: anchor.row ? `li[data-capability="${CSS.escape(anchor.row)}"]` : undefined };
  return filterable(at) ? targetOf(state, at) : { items: [] };
}

/* A doc of the map, by its kind and ID. */
export const docOf = (state: DocqetState, at: MapPick): Doc | undefined => find(KINDS[at.kind].list(state), at.id);
