// docqet:implements capability:see-one-thing-on-a-map component:map-page
import { capabilitiesById, entriesOf, entryCapabilities, featuresServing, find, type Doc, type DocqetState } from "../../state";

/* Every kind of doc with relationships to others, areas included, though theirs are only what they hold. */
export type MapKind = "persona" | "problem" | "initiative" | "area" | "feature" | "capability" | "rule" | "concept" | "entry" | "component" | "mechanism";

/*
 * One way a kind relates to another, as a verb read from its own side, such as
 * a persona's "has" for the problems they have. `of` lists the IDs at the
 * other end.
 */
export type Relationship = { id: string; verb: string; target: MapKind; of: (state: DocqetState, id: string) => string[] };

/* The docs of a list that name `id` in a field, by ID. */
const naming = <T extends Doc>(list: T[], field: (doc: T) => (string | null)[], id: string) => list.filter((d) => field(d).includes(id)).map((d) => d.id);

/*
 * How each kind relates to the others, for a doc's own map and for what a
 * peek says relates it to the page. Within is left out for features and
 * capabilities, since each says that for itself. So is what a mechanism
 * applies to, since that's every capability.
 */
export const RELATIONSHIPS: Record<MapKind, Relationship[]> = {
  persona: [
    { id: "problems", verb: "has", target: "problem", of: (s, id) => find(s.personas, id)?.problems ?? [] },
    { id: "capabilities", verb: "uses", target: "capability", of: (s, id) => find(s.personas, id)?.capabilities ?? [] },
    { id: "features", verb: "uses", target: "feature", of: (s, id) => find(s.personas, id)?.features ?? [] },
    {
      id: "servedByCapabilities",
      verb: "is served by",
      target: "capability",
      of: (s, id) => naming(s.capabilities, (c) => c.personas, id),
    },
    {
      id: "servedByFeatures",
      verb: "is served by",
      target: "feature",
      of: (s, id) => {
        const p = find(s.personas, id);
        return p ? featuresServing(s, p) : [];
      },
    },
    { id: "initiatives", verb: "is the aim of", target: "initiative", of: (s, id) => find(s.personas, id)?.initiatives ?? [] },
  ],
  problem: [
    { id: "personas", verb: "is felt by", target: "persona", of: (s, id) => find(s.problems, id)?.personas ?? [] },
    {
      id: "features",
      verb: "is solved by",
      target: "feature",
      of: (s, id) => find(s.problems, id)?.features.map((f) => f.feature) ?? [],
    },
    {
      id: "capabilities",
      verb: "is solved by",
      target: "capability",
      of: (s, id) => find(s.problems, id)?.capabilities ?? [],
    },
  ],
  initiative: [
    { id: "personas", verb: "is for", target: "persona", of: (s, id) => find(s.initiatives, id)?.personas ?? [] },
    { id: "features", verb: "includes", target: "feature", of: (s, id) => find(s.initiatives, id)?.features ?? [] },
    { id: "capabilities", verb: "includes", target: "capability", of: (s, id) => find(s.initiatives, id)?.capabilities ?? [] },
    {
      id: "entries",
      verb: "uses",
      target: "entry",
      of: (s, id) => entriesOf(s, capabilitiesById(s, find(s.initiatives, id)?.capabilities ?? [])).map((e) => e.id),
    },
  ],
  area: [],
  feature: [
    {
      id: "problems",
      verb: "solves",
      target: "problem",
      of: (s, id) => find(s.features, id)?.solves.map((c) => c.problem) ?? [],
    },
    { id: "personas", verb: "is used by", target: "persona", of: (s, id) => naming(s.personas, (p) => p.features, id) },
    {
      id: "serves",
      verb: "serves",
      target: "persona",
      of: (s, id) => naming(s.personas, (p) => featuresServing(s, p), id),
    },
    { id: "initiatives", verb: "is in", target: "initiative", of: (s, id) => naming(s.initiatives, (i) => i.features, id) },
  ],
  capability: [
    { id: "problems", verb: "solves", target: "problem", of: (s, id) => find(s.capabilities, id)?.solves ?? [] },
    { id: "usedBy", verb: "is used by", target: "persona", of: (s, id) => find(s.capabilities, id)?.usedBy ?? [] },
    { id: "personas", verb: "serves", target: "persona", of: (s, id) => find(s.capabilities, id)?.personas ?? [] },
    { id: "rules", verb: "follows", target: "rule", of: (s, id) => find(s.capabilities, id)?.rules ?? [] },
    { id: "concepts", verb: "uses", target: "concept", of: (s, id) => find(s.capabilities, id)?.concepts ?? [] },
    { id: "entries", verb: "uses", target: "entry", of: (s, id) => find(s.capabilities, id)?.entries ?? [] },
    { id: "initiatives", verb: "is in", target: "initiative", of: (s, id) => find(s.capabilities, id)?.initiatives ?? [] },
    {
      id: "components",
      verb: "is built by",
      target: "component",
      of: (s, id) => naming(s.components, (c) => c.capabilities, id),
    },
  ],
  rule: [
    {
      id: "capabilities",
      verb: "is followed by",
      target: "capability",
      of: (s, id) => find(s.rules, id)?.capabilities ?? [],
    },
    { id: "concepts", verb: "uses", target: "concept", of: (s, id) => find(s.rules, id)?.concepts ?? [] },
    {
      id: "mechanisms",
      verb: "is followed by",
      target: "mechanism",
      of: (s, id) => find(s.rules, id)?.mechanisms ?? [],
    },
    {
      id: "components",
      verb: "is followed by",
      target: "component",
      of: (s, id) => find(s.rules, id)?.components ?? [],
    },
  ],
  concept: [
    {
      id: "capabilities",
      verb: "is used by",
      target: "capability",
      of: (s, id) => find(s.concepts, id)?.capabilities ?? [],
    },
    { id: "rules", verb: "is used by", target: "rule", of: (s, id) => find(s.concepts, id)?.rules ?? [] },
    {
      id: "confused",
      verb: "is confused with",
      target: "concept",
      of: (s, id) => (find(s.concepts, id)?.confusedWith ?? []).flatMap((c) => (c.concept ? [c.concept] : [])),
    },
    {
      id: "entries",
      verb: "has an example in",
      target: "entry",
      of: (s, id) => find(s.concepts, id)?.entries ?? [],
    },
  ],
  entry: [
    {
      id: "capabilities",
      verb: "is used by",
      target: "capability",
      of: (s, id) => find(s.entries, id)?.capabilities ?? [],
    },
    {
      id: "is",
      verb: "is an example of",
      target: "concept",
      of: (s, id) => {
        const is = find(s.entries, id)?.is;
        return is ? [is] : [];
      },
    },
    {
      id: "within",
      verb: "is within",
      target: "entry",
      of: (s, id) => {
        const within = find(s.entries, id)?.within;
        return within ? [within] : [];
      },
    },
    { id: "parts", verb: "holds", target: "entry", of: (s, id) => find(s.entries, id)?.parts ?? [] },
    {
      id: "initiatives",
      verb: "is used in",
      target: "initiative",
      of: (s, id) => {
        const entry = find(s.entries, id);
        return entry ? [...new Set(entryCapabilities(s, entry).flatMap((c) => c.initiatives))] : [];
      },
    },
  ],
  component: [
    { id: "capabilities", verb: "serves", target: "capability", of: (s, id) => find(s.components, id)?.capabilities ?? [] },
    { id: "rules", verb: "follows", target: "rule", of: (s, id) => find(s.components, id)?.rules ?? [] },
    {
      id: "within",
      verb: "is within",
      target: "component",
      of: (s, id) => {
        const within = find(s.components, id)?.within;
        return within ? [within] : [];
      },
    },
    { id: "parts", verb: "holds", target: "component", of: (s, id) => find(s.components, id)?.parts ?? [] },
  ],
  mechanism: [{ id: "rules", verb: "follows", target: "rule", of: (s, id) => find(s.mechanisms, id)?.rules ?? [] }],
};
