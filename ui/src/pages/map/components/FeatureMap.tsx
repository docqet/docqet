import type { MouseEvent } from "react";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { GROUP_HEAD, GROUP_PAD, type CanvasGroup, type CanvasItem, type Pos, type Size } from "./Canvas";
import { CapabilityCard } from "./CapabilityCard";
import { FeatureCard } from "./FeatureCard";
import { MaturityRing } from "../../../components/maturity/MaturityRing";
import { ContradictionHint } from "./CapabilityHints";
import { ConceptChips, ConceptIcon } from "../../../components/Concepts";
import { PersonaCard } from "../../../components/Personas";
import { ProjectIcon } from "../../../components/shell/ProductPicker";
import { RiskScore } from "../../../components/risk/RiskScore";
import { ReadinessMark } from "../../../components/Readiness";
import { quarterId } from "./coloring";
import { DocCard } from "./DocCard";
import { KINDS, cardOf, partsOf, type Group, type MapKind, type MapPick, type Shown } from "../kinds";
import { KindIcon } from "../../../components/indexParts";
import {
  areaGroup,
  capabilityCard,
  conceptsOf,
  contradictionsOf,
  featureCard,
  find,
  isExposed,
  personaCard,
  projectName,
  type Area,
  type Capability,
  type Doc,
  type DecisionSpread,
  type DocqetState,
  type Exposure,
  type Gap,
  type MapFilter,
  type Readiness,
  type RiskAcross,
} from "../../../state";
import Tooltip from "@mui/material/Tooltip";
import { AreaIcon } from "../../../components/names";

/* A card's width, and the room between cards, as tidy lays them out. A persona's card is narrower. */
const SLOT = 320;
const PERSONA_SLOT = 280;
const GAP = 28;

/* A row's risk ring: as tall as the row's line, so switching between the map's views doesn't change its height. */
const ROW_RING = 22;

/*
 * A capability's line on a card: its name, any contradiction, its readiness,
 * the exposure from its gaps, and its level. `data` is what each of the map's
 * colorings tints its row or card by: its readiness's quarter, its level, and
 * its exposure's band, as View's coloring styles read them. Clicking it opens it
 * in the peek.
 */
function line(state: DocqetState, c: Capability) {
  const contradictions = contradictionsOf(state, "capability", c.id).map((p) => p.message);
  const { risk, exposure } = c;
  return {
    name: c.name,
    level: c.stability,
    hint: (
      <>
        <ContradictionHint messages={contradictions} />
        <ReadinessMarks readiness={c.readiness} of={c.name} size={ROW_RING} />
        <span className="shows-risk">
          <RiskScore risk={risk} exposure={exposure} decisions={c.readiness.decisions} of={c.name} size={ROW_RING} inButton />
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
 * define it, and one that projects contradict each other on has a warning.
 * Each persona has a small card of their own, and so does each doc of the
 * other kinds showing, such as problems. With `filter`, only what it leaves
 * is on the map, of the kinds it covers: the others stay. Clicking a card,
 * or a capability's row on one, calls `onOpen` with it.
 */
export function mapItems(state: DocqetState, onOpen: (at: MapPick) => void, shown: Shown, filter?: MapFilter | null): CanvasItem[] {
  const features = "feature" in shown;
  const capabilities = "capability" in shown;
  const header = (doc: Doc, type: string) => {
    /* A capability's own card says so on its line instead. */
    const findings = type === "capability" ? [] : contradictionsOf(state, type, doc.id).map((p) => p.message);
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
        <ContradictionHint messages={findings} />
      </Box>
    );
  };
  const items: CanvasItem[] = [
    ...state.capabilities
      .filter((c) => capabilities && (!features || !c.feature || !find(state.features, c.feature)))
      .filter((c) => !filter || filter.capabilities.has(c.id) || filter.cards.has(capabilityCard(c.id)))
      .map((c) => {
        const { data, ...row } = line(state, c);
        return {
          id: capabilityCard(c.id),
          node: (
            <Box className="slot" sx={slotSx} data-capability={c.id} {...data} onClick={opener(onOpen, { kind: "capability", id: c.id })}>
              {header(c, "capability")}
              <CapabilityCard grip {...row} />
            </Box>
          ),
        };
      }),
    ...(features ? state.features : [])
      .filter((feature) => !filter || filter.cards.has(featureCard(feature.id)))
      .map((feature) => {
        const concepts = conceptsOf(state, feature.capabilities);
        return {
          id: featureCard(feature.id),
          node: (
            <Box className="slot" sx={slotSx} data-feature={feature.id} onClick={opener(onOpen, { kind: "feature", id: feature.id })}>
              {header(feature, "feature")}
              <FeatureCard
                grip
                name={feature.name}
                maturity={feature.maturity}
                rows={capabilities}
                hint={
                  <>
                    <ReadinessMarks readiness={feature.readiness} of={feature.name} size={24} />
                    <AreaMarks risk={feature.readiness.gaps} decisions={feature.readiness.decisions} exposure={feature.exposure} of={feature.name} />
                  </>
                }
                capabilities={feature.capabilities.flatMap((cid) => {
                  const c = find(state.capabilities, cid);
                  return c ? [{ id: c.id, ...line(state, c) }] : [];
                })}
                footer={
                  concepts.length ? (
                    <Box component="span" sx={{ display: "flex", alignItems: "flex-start", gap: 1, "& > svg": { mt: "3px" } }}>
                      <ConceptIcon size={15} />
                      <ConceptChips concepts={concepts} onOpen={(id) => onOpen({ kind: "concept", id })} />
                    </Box>
                  ) : undefined
                }
              />
            </Box>
          ),
        };
      }),
  ];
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
const slotSx: SystemStyleObject<Theme> = {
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

/* An area's cards on the map: its features', or with features not showing, their capabilities'. */
const cardsIn = (area: Area, shown: Shown) =>
  "feature" in shown ? area.features.map((id) => featureCard(id)) : "capability" in shown ? area.capabilities.map((id) => capabilityCard(id)) : [];

/* The cards in no area: the features that name none, then the capabilities on no feature's card. */
function cardsInNoArea(state: DocqetState, shown: Shown): string[] {
  const inArea = (feature: string | null) => {
    const f = feature ? find(state.features, feature) : undefined;
    return !!f?.area && !!find(state.areas, f.area);
  };
  if (!("feature" in shown)) return "capability" in shown ? state.capabilities.filter((c) => !inArea(c.feature)).map((c) => capabilityCard(c.id)) : [];
  return [
    ...state.features.filter((f) => !inArea(f.id)).map((f) => featureCard(f.id)),
    ...("capability" in shown ? state.capabilities.filter((c) => !c.feature || !find(state.features, c.feature)).map((c) => capabilityCard(c.id)) : []),
  ];
}

/* Every card of a lane's kind, whether or not it's drawn. */
const laneCards = (state: DocqetState, kind: MapKind) => KINDS[kind].list(state).map((d) => cardOf({ kind, id: d.id }));

/* The features' and capabilities' cards: every feature's, then each capability's not on a feature's card. */
function productCards(state: DocqetState, shown: Shown): string[] {
  const features = "feature" in shown;
  return [
    ...(features ? state.features.map((f) => featureCard(f.id)) : []),
    ...("capability" in shown
      ? state.capabilities.filter((c) => !features || !c.feature || !find(state.features, c.feature)).map((c) => capabilityCard(c.id))
      : []),
  ];
}

/* A feature's or capability's card's doc. */
function cardDoc(state: DocqetState, card: string) {
  const at = card.indexOf(":");
  const id = card.slice(at + 1);
  return card.slice(0, at) === "feature" ? find(state.features, id) : find(state.capabilities, id);
}

/*
 * What a feature's or capability's card is in, of a grouping by project or
 * initiative, by ID: the projects that define it, or the initiatives it's
 * part of, a feature through its capabilities, as each initiative says.
 */
function cardIn(state: DocqetState, card: string, group: "project" | "initiative"): string[] {
  const doc = cardDoc(state, card);
  if (!doc) return [];
  if (group === "project") return [...new Set(doc.from.map((f) => f.project))];
  if (card.startsWith("feature:")) return state.initiatives.filter((i) => i.features.includes(doc.id)).map((i) => i.id);
  return (find(state.capabilities, doc.id)?.initiatives ?? []).filter((id) => find(state.initiatives, id));
}

/* A region features and capabilities are grouped into: its ID, its cards, and, for one that's a doc, which. */
type Region = { id: string; items: string[]; at?: MapPick };

/*
 * The regions features and capabilities are grouped into, each with its
 * cards: each area's, then what's in no area; each project's, then what
 * several projects define; each initiative's, then what's part of several,
 * then what's part of none; or none.
 */
function productRegions(state: DocqetState, shown: Shown, group: Group): Region[] {
  if (group === "area")
    return [
      ...state.areas.map((a) => ({ id: areaGroup(a.id), items: cardsIn(a, shown), at: { kind: "area" as const, id: a.id } })),
      { id: areaGroup(null), items: cardsInNoArea(state, shown) },
    ];
  if (group === "none") return [];
  const cards = productCards(state, shown).map((card) => ({ card, of: cardIn(state, card, group) }));
  const ofOnly = (id: string) => cards.filter((c) => c.of.length === 1 && c.of[0] === id).map((c) => c.card);
  if (group === "project")
    return [
      ...state.projects.map((p) => ({ id: `project:${p.id}`, items: ofOnly(p.id) })),
      { id: "project:", items: cards.filter((c) => c.of.length !== 1).map((c) => c.card) },
    ];
  return [
    ...state.initiatives.map((i) => ({ id: `in-initiative:${i.id}`, items: ofOnly(i.id), at: { kind: "initiative" as const, id: i.id } })),
    { id: "in-initiative:several", items: cards.filter((c) => c.of.length > 1).map((c) => c.card) },
    { id: "in-initiative:", items: cards.filter((c) => !c.of.length).map((c) => c.card) },
  ];
}

/* The components showing that are within none showing: the top of each tree. */
const rootComponents = (state: DocqetState) => state.components.filter((c) => !c.within || !find(state.components, c.within)).map((c) => c.id);

/* The cards of a component's parts, theirs and so on down: those with no parts of their own, which are cards. */
function leafCards(state: DocqetState, id: string): string[] {
  return partsOf(state, id).flatMap((p) => (partsOf(state, p).length ? leafCards(state, p) : [cardOf({ kind: "component", id: p })]));
}

/*
 * Each area as a region behind its features' cards, labelled on one line
 * with its name, the projects that define it when several are showing, and
 * its maturity, worked out from its features. Then, when there's any, a
 * region of what's in no area: features that name none, and capabilities in
 * no feature. A region wraps whichever of its cards are on the map, so one
 * with none drawn has none. Clicking an area's calls `onOpen` with it.
 */
export function mapGroups(state: DocqetState, onOpen: (at: MapPick) => void, shown: Shown, group: Group): CanvasGroup[] {
  return [...productGroups(state, onOpen, shown, group), ...("component" in shown ? componentGroups(state, onOpen) : [])];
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
function productGroups(state: DocqetState, onOpen: (at: MapPick) => void, shown: Shown, group: Group): CanvasGroup[] {
  if (group === "none") return [];
  if (group === "project" || group === "initiative")
    return productRegions(state, shown, group)
      .filter((r) => r.items.length)
      .map((r) => {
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
          items: r.items,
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
  const groups: CanvasGroup[] = state.areas.map((area) => {
    const features = area.features.flatMap((id) => find(state.features, id) ?? []);
    return {
      id: areaGroup(area.id),
      items: cardsIn(area, shown),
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
                /* The projects that define it, when several are showing. */
                <Box component="span" sx={[ellipsisSx, { flex: "0 3 auto", fontSize: 12, color: "text.disabled" }]}>
                  {[...new Set(area.from.map((f) => f.project))].map((id) => projectName(state, id)).join(" + ")}
                </Box>
              ) : null}
            </Box>
          </Tooltip>
          <Box component="span" sx={{ display: "contents", "& > :is(.shows-risk, .shows-readiness)": areaEndSx }} data-no-pan>
            <ReadinessMarks readiness={area.readiness} of={area.name} size={24} />
            <AreaMarks risk={area.readiness.gaps} decisions={area.readiness.decisions} exposure={area.exposure} of={area.name} />
          </Box>
          {area.maturity !== null ? (
            <Box component="span" className="shows-stability" sx={areaEndSx} data-no-pan>
              <MaturityRing
                progress={area.maturity}
                subject="area"
                count={features.filter((f) => f.maturity !== null).length}
                label={`${area.name} maturity`}
                size={24}
                spread={features.map((f) => f.band)}
              />
            </Box>
          ) : null}
        </>
      ),
    };
  });
  const loose = cardsInNoArea(state, shown);
  if (loose.length)
    groups.push({
      id: areaGroup(null),
      items: loose,
      label: (
        <Box component="span" sx={[ellipsisSx, { flex: "0 1 auto", fontSize: 15, fontWeight: 700, color: "text.secondary" }]}>
          No area
        </Box>
      ),
    });
  return groups;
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
}: {
  risk: RiskAcross<Gap> | undefined;
  decisions: DecisionSpread | undefined;
  exposure: Exposure | undefined;
  of: string;
}) {
  if (!risk || !decisions || !exposure || !isExposed(exposure, risk, decisions)) return null;
  return (
    <span className="shows-risk">
      <RiskScore risk={risk} exposure={exposure} decisions={decisions} of={of} size={24} inButton />
    </span>
  );
}

/*
 * Readiness on the map, only in its view: its pie and percentage, in its
 * own colors. Nothing when nothing is started, since drafts don't count.
 */
function ReadinessMarks({ readiness, of, size }: { readiness: Readiness; of: string; size: number }) {
  if (readiness.percent === null) return null;
  return (
    <Box component="span" className="shows-readiness" sx={{ display: "inline-flex", alignItems: "center" }}>
      <ReadinessMark readiness={readiness} of={`Readiness of ${of}`} size={size} bare inButton />
    </Box>
  );
}

/* How many card columns tidy puts side by side across areas, and the room between areas. */
const ACROSS = 4;
const AREA_GAP = 36;

/* Masonry: each card into whichever of `columns` is shortest so far. Returns how tall it came out. */
function pack(ids: string[], columns: number, x: number, y: number, height: (id: string) => number, positions: Record<string, Pos>) {
  const tops: number[] = Array(columns).fill(y);
  for (const id of ids) {
    const column = tops.indexOf(Math.min(...tops));
    positions[id] = { x: x + column * (SLOT + GAP), y: tops[column] };
    tops[column] += height(id) + GAP;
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
 * each card goes into whichever column is shortest so far. Components with
 * parts are regions holding them, nested as they are.
 */
export function tidyMap(state: DocqetState, sizes: Record<string, Size>, shown: Shown, group: Group): Record<string, Pos> {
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
  if (group !== "none") {
    const regions = productRegions(state, shown, group)
      .map((r) => r.items.filter(drawn))
      .filter((ids) => ids.length);
    let x = 0;
    let used = 0;
    let row = 0;
    for (const ids of regions) {
      const across = Math.min(ids.length, 3);
      if (used && used + across > ACROSS) {
        y += row + AREA_GAP;
        x = used = row = 0;
      }
      const inner = pack(ids, across, x + GROUP_PAD, y + GROUP_HEAD, height, positions);
      row = Math.max(row, GROUP_HEAD + inner + GROUP_PAD);
      x += across * (SLOT + GAP) - GAP + GROUP_PAD * 2 + AREA_GAP;
      used += across;
    }
    if (regions.length) y += row + AREA_GAP;
  } else {
    const ids = productCards(state, shown).filter(drawn);
    if (ids.length) y += pack(ids, Math.min(ids.length, ACROSS), 0, y, height, positions) + AREA_GAP;
  }
  BELOW.forEach(lane);
  return positions;
}
