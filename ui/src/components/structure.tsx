// docqet:implements capability:view-gaps capability:view-decisions
import Box from "@mui/material/Box";
import { InitiativeIcon } from "./shell/Scope";
import { NAMES } from "./names";
import { docHref } from "../routes";
import { areaOfCapability, find, onOf, technicalDoc, type Capability, type DocqetState } from "../state";

/*
 * Grouping by the product's structure, as a list offers it beside its own
 * orders: by the area, feature, initiative or persona each thing is for,
 * through the capabilities it's on. Something on several capabilities falls
 * in every group one of them is in, so it can show more than once, and
 * something on none of a kind falls in that kind's "In no …" group, last.
 * It's how a list is grouped, not what's in it: that's the scope's.
 */
export const STRUCTURE_KINDS = ["area", "feature", "initiative", "persona"] as const;
export type StructureKind = (typeof STRUCTURE_KINDS)[number];
export const STRUCTURE_NAMES: Record<StructureKind, { one: string; many: string }> = {
  area: { one: "Area", many: "areas" },
  feature: { one: "Feature", many: "features" },
  initiative: { one: "Initiative", many: "initiatives" },
  persona: { one: "Persona", many: "personas" },
};

/* The capabilities a doc covers, by reference, among those showing: one capability, a feature's or an area's, or those a mechanism or component lists. */
export function capabilitiesOfSubject(state: DocqetState, type: string, id: string): Capability[] {
  const byId = (ids: string[]) => ids.flatMap((c) => find(state.capabilities, c) ?? []);
  switch (type) {
    case "capability":
      return byId([id]);
    case "feature":
      return byId(find(state.features, id)?.capabilities ?? []);
    case "area":
      return state.capabilities.filter((c) => areaOfCapability(state, c)?.id === id);
    case "mechanism":
    case "component":
      return byId(technicalDoc(state, `${type}:${id}`)?.capabilities ?? []);
  }
  return [];
}

/* The capabilities the docs a gap, tradeoff or decision is on cover, each once. */
export const capabilitiesOn = (state: DocqetState, on: string[]): Capability[] => [
  ...new Set(onOf({ on }).flatMap(({ type, id }) => capabilitiesOfSubject(state, type, id))),
];

/* The IDs of a kind a capability is in. */
function idsOf(state: DocqetState, c: Capability, kind: StructureKind): string[] {
  switch (kind) {
    case "area": {
      const a = areaOfCapability(state, c);
      return a ? [a.id] : [];
    }
    case "feature":
      return c.feature ? [c.feature] : [];
    case "initiative":
      return c.initiatives;
    case "persona":
      // docqet:gap gap:users-missing-when-narrowed
      return c.usedBy;
  }
}

/* Each doc of a kind showing, in the order it's listed. */
function docsOf(state: DocqetState, kind: StructureKind): { id: string; name: string }[] {
  switch (kind) {
    case "area":
      return state.areas;
    case "feature":
      return state.features;
    case "initiative":
      return state.initiatives;
    case "persona":
      return state.personas;
  }
}

export type StructureGroup<T> = { id: string | null; name: string; items: T[] };

/*
 * Items grouped by a kind, through the capabilities each is on: a group per
 * doc of the kind with something in it, in the order they're listed, keeping
 * the items' own order within each, then those in none showing.
 */
export function byStructure<T>(state: DocqetState, items: T[], capabilitiesOf: (item: T) => Capability[], kind: StructureKind): StructureGroup<T>[] {
  const docs = docsOf(state, kind);
  const showing = new Set(docs.map((d) => d.id));
  const groups = new Map<string, T[]>();
  const none: T[] = [];
  for (const item of items) {
    const ids = new Set(
      capabilitiesOf(item)
        .flatMap((c) => idsOf(state, c, kind))
        .filter((id) => showing.has(id)),
    );
    if (!ids.size) none.push(item);
    for (const id of ids) {
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id)!.push(item);
    }
  }
  const out: StructureGroup<T>[] = docs.flatMap((d) => (groups.has(d.id) ? [{ id: d.id, name: d.name, items: groups.get(d.id)! }] : []));
  if (none.length) out.push({ id: null, name: `In no ${STRUCTURE_NAMES[kind].one.toLowerCase()}`, items: none });
  return out;
}

/* A group's heading: the doc, as a link to its page with its mark, or "In no …" in the muted color. */
export function StructureHead({ kind, group }: { kind: StructureKind; group: { id: string | null; name: string } }) {
  if (!group.id)
    return (
      <Box component="span" sx={{ fontWeight: 600, color: "text.secondary" }}>
        {group.name}
      </Box>
    );
  const icon = kind === "initiative" ? <InitiativeIcon size={15} /> : NAMES[kind].icon;
  return (
    <Box
      component="a"
      href={docHref(kind, group.id)}
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: "5px",
        fontWeight: 650,
        color: "inherit",
        textDecoration: "none",
        "& svg": { width: 15, height: 15, fontSize: 15 },
        "&:hover": { color: "primary.main" },
      }}
    >
      {icon}
      {group.name}
    </Box>
  );
}
