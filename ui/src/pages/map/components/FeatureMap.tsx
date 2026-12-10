import type { MouseEvent } from "react";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { GROUP_HEAD, GROUP_PAD, type CanvasGroup, type CanvasItem, type Pos, type Size } from "./Canvas";
import { CapabilityCard } from "./CapabilityCard";
import { FeatureCard } from "./FeatureCard";
import { MaturityRing } from "../../../components/maturity/MaturityRing";
import { DuplicateHint } from "./CapabilityHints";
import { ConceptChips, ConceptIcon } from "../../../components/Concepts";
import { PersonaCard } from "../../../components/Personas";
import { ProjectIcon } from "../../../components/shell/ProductPicker";
import { RiskScore } from "../../../components/risk/RiskScore";
import { ReadinessMark } from "../../../components/Readiness";
import { quarterId } from "./coloring";
import { DocCard } from "./DocCard";
import { KINDS, cardOf, partsOf, stacksCards, type Group, type MapKind, type MapPick, type Shown, type Stack } from "../kinds";
import { KindIcon } from "../../../components/indexParts";
import {
  areaGroup,
  capabilityCard,
  conceptsOf,
  duplicatesOf,
  featureCard,
  find,
  isExposed,
  personaCard,
  projectName,
  type Capability,
  type Doc,
  type DecisionSpread,
  type DocqetState,
  type Exposure,
  type Feature,
  type Gap,
  type MapFilter,
  type Readiness,
  type RiskAcross,
} from "../../../state";
import Tooltip from "@mui/material/Tooltip";
import { AreaIcon } from "../../../components/names";
import type { FigureOf } from "../../../components/popovers/FigureParts";

/* A card's width, and the room between cards, as tidy lays them out. A persona's card is narrower. */
const SLOT = 320;
const PERSONA_SLOT = 280;
const GAP = 28;

/* A row's risk ring: as tall as the row's line, so switching between the map's views doesn't change its height. */
const ROW_RING = 22;

/*
 * A capability's line on a card: its name, whether it's declared more than once, its readiness,
 * the exposure from its gaps, and its level. `data` is what each of the map's
 * colorings tints its row or card by: its readiness's quarter, its level, and
 * its exposure's band, as View's coloring styles read them. Clicking it opens it
 * in the peek.
 */
function line(state: DocqetState, c: Capability) {
  const duplicates = duplicatesOf(state, "capability", c.id).map((p) => p.message);
  const { risk, exposure } = c;
  return {
    name: c.name,
    level: c.stability,
    hint: (
      <>
        <DuplicateHint messages={duplicates} />
        <ReadinessMarks readiness={c.readiness} of={{ kind: "capability", name: c.name, id: c.id }} size={ROW_RING} />
        <span className="shows-risk">
          <RiskScore
            risk={risk}
            exposure={exposure}
            decisions={c.readiness.decisions}
            of={c.name}
            exposureOf={{ kind: "capability", name: c.name, id: c.id }}
            readiness={c.readiness}
            inButton
          />
        </span>
      </>
    ),
    data: {
      "data-readiness": c.readiness.band ? quarterId(c.readiness.band) : undefined,
      "data-level": c.stability ?? undefined,
      "data-risk-band": isExposed(exposure, risk, c.readiness.decisions) ? exposure.band?.id : undefined,
    },
  };
}

/*
 * A click on a card opens what it is in the peek: the capability whose row
 * it's on, or else the card's own. Not a click on its grip or a button in it,
 * nor one in a popover it opened.
 */
const opener = (onOpen: (at: MapPick) => void, pick: MapPick) => (e: MouseEvent<HTMLElement>) => {
  const target = e.target as HTMLElement;
  if (!e.currentTarget.contains(target) || target.closest(".grip, button, a, [data-no-pan]")) return;
  const row = target.closest<HTMLElement>("li[data-capability]")?.dataset.capability;
  onOpen(row ? { kind: "capability", id: row } : pick);
};

/*
 * The map's cards, of the kinds `shown`: each feature, holding its
 * capabilities, by name, unless capabilities aren't showing, and each
 * capability in no feature on a card of its own, as is every capability when
 * features aren't showing. The cards keep to what shows how things relate:
 * names, levels and maturity, and each feature ends with the concepts its
 * capabilities use, which open in the peek; its steps and the rules are on
 * each one's page. With several projects showing, each card says which
 * write it, and one declared more than once has a warning.
 * Each persona has a small card of their own, and so does each doc of the
 * other kinds showing, such as problems. With `filter`, only what it leaves
 * is on the map, of the kinds it covers: the others stay. Clicking a card,
 * or a capability's row on one, calls `onOpen` with it.
 */
export function mapItems(state: DocqetState, onOpen: (at: MapPick) => void, shown: Shown, stack: Stack, filter?: MapFilter | null): CanvasItem[] {
  const capabilities = "capability" in shown;
  /* Concepts shown as cards of their own aren't also chips on features: each thing shows once. */
  const chips = !("concept" in shown);
  const header = (doc: Doc, type: string) => {
    /* A capability's own card says so on its line instead. */
    const findings = type === "capability" ? [] : duplicatesOf(state, type, doc.id).map((p) => p.message);
    const projects = [...new Set(doc.from.map((f) => f.project))];
    const ownProjects = state.projects.length > 1;
    if (!ownProjects && !findings.length) return null;
    return (
      <Box component="span" sx={{ display: "flex", alignItems: "center", gap: "5px", m: "0 0 6px 2px", color: "text.disabled", fontSize: 12, fontWeight: 500 }}>
        {ownProjects ? (
          <>
            <ProjectIcon size={13} />
            {projects.map((id) => projectName(state, id)).join(" + ")}
          </>
        ) : null}
        <DuplicateHint messages={findings} />
      </Box>
    );
  };
  const kept = (card: string) => {
    if (!filter) return true;
    const capability = card.startsWith("capability:") ? card.slice("capability:".length) : null;
    return filter.cards.has(card) || (capability !== null && filter.capabilities.has(capability));
  };
  const items: CanvasItem[] = productUnits(state, shown, stack)
    .flatMap((u) => u.cards)
    .filter(kept)
    .flatMap((card): CanvasItem[] => {
      const id = card.slice(card.indexOf(":") + 1);
      if (card.startsWith("capability:")) {
        const c = find(state.capabilities, id);
        if (!c) return [];
        const { data, ...row } = line(state, c);
        return [
          {
            id: card,
            node: (
              <Box className="slot" sx={slotSx} data-capability={c.id} {...data} onClick={opener(onOpen, { kind: "capability", id: c.id })}>
                {header(c, "capability")}
                <CapabilityCard grip {...row} />
              </Box>
            ),
          },
        ];
      }
      const feature = find(state.features, id);
      if (!feature) return [];
      const concepts = chips ? conceptsOf(state, feature.capabilities) : [];
      return [
        {
          id: card,
          node: (
            <Box className="slot" sx={slotSx} data-feature={feature.id} onClick={opener(onOpen, { kind: "feature", id: feature.id })}>
              {header(feature, "feature")}
              <FeatureCard
                grip
                name={feature.name}
                id={feature.id}
                readiness={feature.readiness}
                maturity={feature.maturity}
                rows={capabilities}
                hint={
                  <>
                    <ReadinessMarks readiness={feature.readiness} of={{ kind: "feature", name: feature.name, id: feature.id }} size={24} />
                    <AreaMarks
                      risk={feature.readiness.gaps}
                      decisions={feature.readiness.decisions}
                      exposure={feature.exposure}
                      of={{ kind: "feature", name: feature.name, id: feature.id }}
                      readiness={feature.readiness}
                    />
                  </>
                }
                capabilities={
                  stacksCards(shown, stack)
                    ? []
                    : feature.capabilities.flatMap((cid) => {
                        const c = find(state.capabilities, cid);
                        return c ? [{ id: c.id, ...line(state, c) }] : [];
                      })
                }
                footer={
                  concepts.length ? (
                    <Box component="span" sx={{ display: "flex", alignItems: "flex-start", gap: 1, "& > svg": { mt: "3px" } }}>
                      <ConceptIcon size={15} />
                      <ConceptChips concepts={concepts} onOpen={(cid) => onOpen({ kind: "concept", id: cid })} />
                    </Box>
                  ) : undefined
                }
              />
            </Box>
          ),
        },
      ];
    });
  if ("persona" in shown)
    for (const p of state.personas) {
      if (filter && !filter.cards.has(personaCard(p.id))) continue;
      items.push({
        id: personaCard(p.id),
        node: (
          <Box className="slot" sx={[slotSx, { width: PERSONA_SLOT }]} data-persona={p.id} onClick={opener(onOpen, { kind: "persona", id: p.id })}>
            <PersonaCard state={state} persona={p} />
          </Box>
        ),
      });
    }
  for (const kind of LANES)
    if (kind !== "persona" && kind in shown)
      for (const d of KINDS[kind].list(state)) {
        /* A component with parts is the region holding them. */
        if (kind === "component" && partsOf(state, d.id).length) continue;
        const at = { kind, id: d.id };
        items.push({
          id: cardOf(at),
          node: (
            <Box className="slot" sx={[slotSx, { width: PERSONA_SLOT }]} data-doc={cardOf(at)} onClick={opener(onOpen, at)}>
              <DocCard kind={kind} name={d.name} />
            </Box>
          ),
        });
      }
  return items;
}

/*
 * A card's place on the map, `slot` to the page's rules for what's lit. What
 * can be clicked lights up while hovered, the same as while it's open in the
 * peek (focusSx, in View): a card, or a capability's row in one, on its own.
 * A row's grip, buttons and marks keep their own clicks.
 */
export const slotSx: SystemStyleObject<Theme> = {
  width: SLOT,
  "& > .MuiCard-root, & li[data-capability]": { transition: "border-color 120ms, box-shadow 120ms, background-color 120ms" },
  "&:hover:not(:has(li[data-capability]:hover, button:hover)) > .MuiCard-root": {
    borderColor: "primary.main",
    boxShadow: (t) => t.vars.palette.lit.ring,
  },
  "& li[data-capability]:hover": { bgcolor: "lit.row", boxShadow: (t) => `inset 3px 0 ${t.vars.palette.primary.main}` },
};

/* The kinds that are each a lane of small cards, above the areas or below them, in order. */
const LANES: MapKind[] = ["persona", "problem", "constraint", "initiative", "rule", "concept", "component", "mechanism"];
const ABOVE: MapKind[] = ["persona", "problem", "constraint", "initiative"];
const BELOW: MapKind[] = ["rule", "concept", "component", "mechanism"];

/* Every card of a lane's kind, whether or not it's drawn. */
const laneCards = (state: DocqetState, kind: MapKind) => KINDS[kind].list(state).map((d) => cardOf({ kind, id: d.id }));

/*
 * A part of the features and capabilities on the map, as regions group them:
 * a feature's card, with its capabilities as rows; a capability's card, when
 * it's on no feature's; or, with capabilities stacked as cards, a feature's
 * region, `region`, holding its capabilities' cards. `id` is the card's or
 * the region's, which are the same: `feature:<id>` or `capability:<id>`.
 */
type Unit = { id: string; cards: string[]; region: boolean };

/*
 * Every unit: each feature, then each capability on no feature's card, of
 * the kinds showing. A feature with no capabilities showing is a card even
 * with capabilities stacked as cards, so it doesn't vanish.
 */
function productUnits(state: DocqetState, shown: Shown, stack: Stack): Unit[] {
  const features = "feature" in shown;
  const cards = stacksCards(shown, stack);
  return [
    ...(features ? state.features : []).map((f): Unit => {
      const own = cards ? f.capabilities.filter((id) => find(state.capabilities, id)).map((id) => capabilityCard(id)) : [];
      return own.length ? { id: featureCard(f.id), cards: own, region: true } : { id: featureCard(f.id), cards: [featureCard(f.id)], region: false };
    }),
    ...("capability" in shown ? state.capabilities.filter((c) => !features || !c.feature || !find(state.features, c.feature)) : []).map((c): Unit => ({
      id: capabilityCard(c.id),
      cards: [capabilityCard(c.id)],
      region: false,
    })),
  ];
}

/* A unit's doc: its feature or capability. */
function unitDoc(state: DocqetState, unit: Unit) {
  const id = unit.id.slice(unit.id.indexOf(":") + 1);
  return unit.id.startsWith("feature:") ? find(state.features, id) : find(state.capabilities, id);
}

/* The area a unit is in, through its feature for a capability, or null. */
function unitArea(state: DocqetState, unit: Unit): string | null {
  const id = unit.id.slice(unit.id.indexOf(":") + 1);
  const feature = unit.id.startsWith("feature:") ? id : find(state.capabilities, id)?.feature;
  const area = feature ? find(state.features, feature)?.area : null;
  return area && find(state.areas, area) ? area : null;
}

/*
 * What a unit is in, of a grouping by project or initiative, by ID: the
 * projects that write it, or the initiatives it's part of, a feature
 * through its capabilities, as each initiative says.
 */
function unitIn(state: DocqetState, unit: Unit, group: "project" | "initiative"): string[] {
  const doc = unitDoc(state, unit);
  if (!doc) return [];
  if (group === "project") return [...new Set(doc.from.map((f) => f.project))];
  if (unit.id.startsWith("feature:")) return state.initiatives.filter((i) => i.features.includes(doc.id)).map((i) => i.id);
  return (find(state.capabilities, doc.id)?.initiatives ?? []).filter((id) => find(state.initiatives, id));
}

/* A region features and capabilities are grouped into: its ID, its units, and, for one that's a doc, which. */
type Region = { id: string; units: Unit[]; at?: MapPick };

/*
 * The regions units are grouped into: each area's, then what's in no area;
 * each project's, then what several projects define; each initiative's,
 * then what's part of several, then what's part of none; or none.
 */
function productRegions(state: DocqetState, units: Unit[], group: Group): Region[] {
  if (group === "none") return [];
  if (group === "area") {
    const areas = units.map((u) => ({ u, area: unitArea(state, u) }));
    return [
      ...state.areas.map((a) => ({
        id: areaGroup(a.id),
        units: areas.filter((x) => x.area === a.id).map((x) => x.u),
        at: { kind: "area" as const, id: a.id },
      })),
      { id: areaGroup(null), units: areas.filter((x) => x.area === null).map((x) => x.u) },
    ];
  }
  const of = units.map((u) => ({ u, of: unitIn(state, u, group) }));
  const only = (id: string) => of.filter((x) => x.of.length === 1 && x.of[0] === id).map((x) => x.u);
  if (group === "project")
    return [
      ...state.projects.map((p) => ({ id: `project:${p.id}`, units: only(p.id) })),
      { id: "project:", units: of.filter((x) => x.of.length !== 1).map((x) => x.u) },
    ];
  return [
    ...state.initiatives.map((i) => ({ id: `in-initiative:${i.id}`, units: only(i.id), at: { kind: "initiative" as const, id: i.id } })),
    { id: "in-initiative:several", units: of.filter((x) => x.of.length > 1).map((x) => x.u) },
    { id: "in-initiative:", units: of.filter((x) => !x.of.length).map((x) => x.u) },
  ];
}

/* A region's cards, its units' and theirs, and the feature regions inside it. */
const regionItems = (r: Region) => ({ items: r.units.flatMap((u) => u.cards), parts: r.units.filter((u) => u.region).map((u) => u.id) });

/* The components showing that are within none showing: the top of each tree. */
const rootComponents = (state: DocqetState) => state.components.filter((c) => !c.within || !find(state.components, c.within)).map((c) => c.id);

/* The cards of a component's parts, theirs and so on down: those with no parts of their own, which are cards. */
function leafCards(state: DocqetState, id: string): string[] {
  return partsOf(state, id).flatMap((p) => (partsOf(state, p).length ? leafCards(state, p) : [cardOf({ kind: "component", id: p })]));
}

/*
 * Each area as a region behind its features' cards, labelled on one line
 * with its name, the projects that write it when several are showing, and
 * its maturity, worked out from the capabilities in its features. Then, when there's any, a
 * region of what's in no area: features that name none, and capabilities in
 * no feature. A region wraps whichever of its cards are on the map, so one
 * with none drawn has none. Clicking an area's calls `onOpen` with it.
 */
export function mapGroups(state: DocqetState, onOpen: (at: MapPick) => void, shown: Shown, group: Group, stack: Stack): CanvasGroup[] {
  const units = productUnits(state, shown, stack);
  return [
    ...productGroups(state, onOpen, productRegions(state, units, group), group),
    ...featureGroups(state, onOpen, units),
    ...("component" in shown ? componentGroups(state, onOpen) : []),
  ];
}

/*
 * With capabilities stacked as cards, each feature with any as a region
 * holding their cards, in place of its card: labelled as its card is, with
 * its name, readiness, exposure and maturity. Clicking one opens it.
 */
function featureGroups(state: DocqetState, onOpen: (at: MapPick) => void, units: Unit[]): CanvasGroup[] {
  return units
    .filter((u) => u.region)
    .flatMap((u) => {
      const feature = unitDoc(state, u) as Feature | undefined;
      if (!feature) return [];
      const at = { kind: "feature" as const, id: feature.id };
      const capabilities = feature.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
      return [
        {
          id: u.id,
          items: u.cards,
          onOpen: () => onOpen(at),
          label: (
            <>
              <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
                <KindIcon kind="feature" size={15} />
                <Box component="span" sx={[ellipsisSx, { flex: "0 1 auto", fontSize: 14, fontWeight: 700, color: "text.primary" }]}>
                  {feature.name}
                </Box>
              </Box>
              <Box component="span" sx={{ display: "contents", "& > :is(.shows-risk, .shows-readiness)": areaEndSx }} data-no-pan>
                <ReadinessMarks readiness={feature.readiness} of={{ kind: "feature", name: feature.name, id: feature.id }} size={22} />
                <AreaMarks
                  risk={feature.readiness.gaps}
                  decisions={feature.readiness.decisions}
                  exposure={feature.exposure}
                  of={{ kind: "feature", name: feature.name, id: feature.id }}
                  readiness={feature.readiness}
                />
              </Box>
              {feature.maturity !== null ? (
                <Box component="span" className="shows-stability" sx={areaEndSx} data-no-pan>
                  <MaturityRing
                    progress={feature.maturity}
                    declared={feature.declared}
                    of={{ kind: "feature", name: feature.name, id: feature.id }}
                    count={capabilities.filter((c) => c.stability !== null).length}
                    readiness={feature.readiness}
                    size={22}
                    spread={capabilities.map((c) => c.stability)}
                  />
                </Box>
              ) : null}
            </>
          ),
        },
      ];
    });
}

/*
 * Each component with parts as a region holding them, labelled with its
 * name, in place of its card: those within it with parts of their own are
 * regions inside it, after it. Clicking one calls `onOpen` with it.
 */
function componentGroups(state: DocqetState, onOpen: (at: MapPick) => void): CanvasGroup[] {
  const regions = (id: string): CanvasGroup[] => {
    const parts = partsOf(state, id);
    if (!parts.length) return [];
    const at = { kind: "component" as const, id };
    const own: CanvasGroup = {
      id: cardOf(at),
      items: leafCards(state, id),
      parts: parts.filter((p) => partsOf(state, p).length).map((p) => cardOf({ kind: "component", id: p })),
      onOpen: () => onOpen(at),
      label: (
        <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
          <KindIcon kind="component" size={15} />
          <Box component="span" sx={[ellipsisSx, { flex: "0 1 auto", fontSize: 15, fontWeight: 700, color: "text.primary" }]}>
            {find(state.components, id)?.name ?? id}
          </Box>
        </Box>
      ),
    };
    return [own, ...parts.flatMap(regions)];
  };
  return rootComponents(state).flatMap(regions);
}

/*
 * The regions features and capabilities are grouped into, as
 * `productRegions` lists them: each project's or initiative's labelled with
 * its name, an initiative's opening it, and those for what's in several or
 * none saying so; each area's as below.
 */
function productGroups(state: DocqetState, onOpen: (at: MapPick) => void, regions: Region[], group: Group): CanvasGroup[] {
  const filled = regions.filter((r) => r.units.length);
  if (group === "project" || group === "initiative")
    return filled.map((r) => {
      const own = r.at ? KINDS[r.at.kind].list(state).find((d) => d.id === r.at!.id)?.name : undefined;
      const name =
        group === "project"
          ? r.id === "project:"
            ? "In several projects"
            : projectName(state, r.id.slice("project:".length))
          : (own ?? (r.id === "in-initiative:several" ? "In several initiatives" : "In no initiative"));
      const at = r.at;
      return {
        id: r.id,
        ...regionItems(r),
        onOpen: at ? () => onOpen(at) : undefined,
        label: (
          <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
            {group === "project" ? <ProjectIcon size={15} /> : <KindIcon kind="initiative" size={15} />}
            <Box
              component="span"
              sx={[
                ellipsisSx,
                {
                  flex: "0 1 auto",
                  fontSize: 15,
                  fontWeight: 700,
                  color: at || (group === "project" && r.id !== "project:") ? "text.primary" : "text.secondary",
                },
              ]}
            >
              {name}
            </Box>
          </Box>
        ),
      };
    });
  return filled.map((r): CanvasGroup => {
    const area = r.at ? find(state.areas, r.at.id) : undefined;
    if (!area)
      return {
        id: r.id,
        ...regionItems(r),
        label: (
          <Box component="span" sx={[ellipsisSx, { flex: "0 1 auto", fontSize: 15, fontWeight: 700, color: "text.secondary" }]}>
            No area
          </Box>
        ),
      };
    return {
      id: r.id,
      ...regionItems(r),
      onOpen: () => onOpen({ kind: "area", id: area.id }),
      label: (
        <>
          <Tooltip title="Area">
            <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
              <AreaIcon size={15} />
              <Box component="span" sx={[ellipsisSx, { flex: "0 1 auto", fontSize: 15, fontWeight: 700, color: "text.primary" }]}>
                {area.name}
              </Box>
              {state.projects.length > 1 ? (
                /* The projects that write it, when several are showing. */
                <Box component="span" sx={[ellipsisSx, { flex: "0 3 auto", fontSize: 12, color: "text.disabled" }]}>
                  {[...new Set(area.from.map((f) => f.project))].map((id) => projectName(state, id)).join(" + ")}
                </Box>
              ) : null}
            </Box>
          </Tooltip>
          <Box component="span" sx={{ display: "contents", "& > :is(.shows-risk, .shows-readiness)": areaEndSx }} data-no-pan>
            <ReadinessMarks readiness={area.readiness} of={{ kind: "area", name: area.name, id: area.id }} size={24} />
            <AreaMarks
              risk={area.readiness.gaps}
              decisions={area.readiness.decisions}
              exposure={area.exposure}
              of={{ kind: "area", name: area.name, id: area.id }}
              readiness={area.readiness}
            />
          </Box>
          {area.maturity !== null ? (
            <Box component="span" className="shows-stability" sx={areaEndSx} data-no-pan>
              <MaturityRing
                progress={area.maturity}
                declared={area.declared}
                of={{ kind: "area", name: area.name, id: area.id }}
                count={area.readiness.started}
                from="in its features"
                readiness={area.readiness}
                size={24}
                spread={area.readiness.levels}
              />
            </Box>
          ) : null}
        </>
      ),
    };
  });
}

const ellipsisSx: SystemStyleObject<Theme> = { minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };

/* At the right of the area's line, as what the map shows sits at the right of every card and row: only the coloring's own shows, so only it takes the room. */
const areaEndSx: SystemStyleObject<Theme> = { flex: "none", ml: "auto", cursor: "default" };

/*
 * What the map shows about a feature's or area's capabilities beyond
 * maturity, each only in its view: their exposure, from every gap on
 * them, their own and those of what they're built on, and every rated
 * decision on them, each scored on them, as the server works it out.
 * Nothing when there are no gaps or rated decisions, or none of them is
 * started, since drafts aren't exposed to anything.
 */
function AreaMarks({
  risk,
  decisions,
  exposure,
  of,
  readiness,
}: {
  risk: RiskAcross<Gap> | undefined;
  decisions: DecisionSpread | undefined;
  exposure: Exposure | undefined;
  of: FigureOf;
  readiness: Readiness;
}) {
  if (!risk || !decisions || !exposure || !isExposed(exposure, risk, decisions)) return null;
  return (
    <span className="shows-risk">
      <RiskScore risk={risk} exposure={exposure} decisions={decisions} of={of.name} exposureOf={of} readiness={readiness} inButton />
    </span>
  );
}

/*
 * Readiness on the map, only in its view: its pie and percentage, in its
 * own colors. Nothing when nothing is started, since drafts don't count.
 */
function ReadinessMarks({ readiness, of, size }: { readiness: Readiness; of: FigureOf; size: number }) {
  if (readiness.percent === null) return null;
  return (
    <Box component="span" className="shows-readiness" sx={{ display: "inline-flex", alignItems: "center" }}>
      <ReadinessMark readiness={readiness} of={of} size={size} bare inButton />
    </Box>
  );
}

/* How many card columns tidy puts side by side across areas, and the room between areas. */
const ACROSS = 4;
const AREA_GAP = 36;

/*
 * Masonry: each unit into whichever of `columns` is shortest so far, each
 * column `width` wide. A feature's region stacks its capabilities' cards
 * inside it, under room for its label, and a card on its own sits where
 * those cards would, so they line up. Returns how tall it came out.
 */
function pack(units: Unit[], columns: number, width: number, x: number, y: number, height: (id: string) => number, positions: Record<string, Pos>) {
  const inset = width > SLOT ? GROUP_PAD : 0;
  const tops: number[] = Array(columns).fill(y);
  for (const unit of units) {
    const column = tops.indexOf(Math.min(...tops));
    const left = x + column * (width + GAP);
    let top = tops[column];
    if (unit.region) {
      let card = top + GROUP_HEAD;
      for (const id of unit.cards) {
        positions[id] = { x: left + GROUP_PAD, y: card };
        card += height(id) + GAP;
      }
      top = card - GAP + GROUP_PAD;
    } else {
      positions[unit.cards[0]] = { x: left + inset, y: top };
      top += height(unit.cards[0]);
    }
    tops[column] = top + GAP;
  }
  return Math.max(...tops) - GAP - y;
}

/* How many small cards a lane puts side by side before wrapping. */
const LANE_ACROSS = 5;

/*
 * Where each card goes when tidy, of those drawn: the lanes above the
 * features first, each kind's cards in rows of their own, in no region, then
 * the features' regions, by area or by project, side by side, wrapping once
 * a row is ACROSS columns wide, what's in none last, then the lanes below
 * them. Ungrouped, the features' cards are packed together. Within a region,
 * each feature goes into whichever column is shortest so far, as a card or,
 * with capabilities stacked as cards, as a region of them. Components with
 * parts are regions holding them, nested as they are.
 */
export function tidyMap(state: DocqetState, sizes: Record<string, Size>, shown: Shown, group: Group, stack: Stack): Record<string, Pos> {
  const height = (id: string) => sizes[id]?.h ?? 0;
  const drawn = (id: string) => id in sizes;
  const positions: Record<string, Pos> = {};
  let y = 0;
  /* Cards in rows from `x`, `top`, wrapping every LANE_ACROSS. Returns how wide and tall they came out. */
  const rows = (ids: string[], x: number, top: number) => {
    let bottom = top;
    for (let i = 0; i < ids.length; i += LANE_ACROSS) {
      const row = ids.slice(i, i + LANE_ACROSS);
      row.forEach((id, n) => (positions[id] = { x: x + n * (PERSONA_SLOT + GAP), y: bottom }));
      bottom += Math.max(...row.map(height)) + GAP;
    }
    return { w: ids.length ? Math.min(ids.length, LANE_ACROSS) * (PERSONA_SLOT + GAP) - GAP : 0, h: ids.length ? bottom - GAP - top : 0 };
  };
  /* A component's region at `x`, `top`: its parts' cards in rows, then its parts with parts, each a region inside it. Returns its box's size. */
  const region = (id: string, x: number, top: number): { w: number; h: number } => {
    const parts = partsOf(state, id);
    const cards = parts
      .filter((p) => !partsOf(state, p).length)
      .map((p) => cardOf({ kind: "component", id: p }))
      .filter(drawn);
    const own = rows(cards, x + GROUP_PAD, top + GROUP_HEAD);
    let w = own.w;
    let bottom = top + GROUP_HEAD + (cards.length ? own.h + GAP : 0);
    for (const p of parts.filter((p) => partsOf(state, p).length)) {
      const inner = region(p, x + GROUP_PAD, bottom);
      w = Math.max(w, inner.w);
      bottom += inner.h + GAP;
    }
    return { w: w + GROUP_PAD * 2, h: bottom - GAP - top + GROUP_PAD };
  };
  const lane = (kind: MapKind) => {
    if (!(kind in shown)) return;
    if (kind === "component") {
      const roots = rootComponents(state);
      const loose = rows(
        roots
          .filter((id) => !partsOf(state, id).length)
          .map((id) => cardOf({ kind, id }))
          .filter(drawn),
        0,
        y,
      );
      if (loose.h) y += loose.h + AREA_GAP;
      let x = 0;
      let tallest = 0;
      for (const id of roots.filter((id) => partsOf(state, id).length)) {
        const b = region(id, x, y);
        x += b.w + AREA_GAP;
        tallest = Math.max(tallest, b.h);
      }
      if (tallest) y += tallest + AREA_GAP;
      return;
    }
    const placed = rows(laneCards(state, kind).filter(drawn), 0, y);
    if (placed.h) y += placed.h + AREA_GAP;
  };
  ABOVE.forEach(lane);
  /* The features' units, with only their cards that are drawn, and a column wide enough for a feature's region when there's any. */
  const units = productUnits(state, shown, stack)
    .map((u) => ({ ...u, cards: u.cards.filter(drawn) }))
    .filter((u) => u.cards.length);
  const column = units.some((u) => u.region) ? SLOT + GROUP_PAD * 2 : SLOT;
  if (group !== "none") {
    const regions = productRegions(state, units, group)
      .map((r) => r.units)
      .filter((us) => us.length);
    let x = 0;
    let used = 0;
    let row = 0;
    for (const us of regions) {
      const across = Math.min(us.length, 3);
      if (used && used + across > ACROSS) {
        y += row + AREA_GAP;
        x = used = row = 0;
      }
      const inner = pack(us, across, column, x + GROUP_PAD, y + GROUP_HEAD, height, positions);
      row = Math.max(row, GROUP_HEAD + inner + GROUP_PAD);
      x += across * (column + GAP) - GAP + GROUP_PAD * 2 + AREA_GAP;
      used += across;
    }
    if (regions.length) y += row + AREA_GAP;
  } else if (units.length) {
    y += pack(units, Math.min(units.length, ACROSS), column, 0, y, height, positions) + AREA_GAP;
  }
  BELOW.forEach(lane);
  return positions;
}
