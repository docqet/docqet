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
  type Area,
  type Capability,
  type Doc,
  type DecisionSpread,
  type DocqetState,
  type Exposure,
  type Gap,
  type MapFilter,
  type Pick,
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
const opener = (onOpen: (at: Pick) => void, pick: Pick) => (e: MouseEvent<HTMLElement>) => {
  const target = e.target as HTMLElement;
  if (!e.currentTarget.contains(target) || target.closest(".grip, button, a, [data-no-pan]")) return;
  const row = target.closest<HTMLElement>("li[data-capability]")?.dataset.capability;
  onOpen(row ? { kind: "capability", id: row } : pick);
};

/*
 * The map's cards: each feature, holding its capabilities, by name, and
 * each capability in no feature on a card of its own. The cards keep to what
 * shows how things relate: names, levels and maturity, and each feature ends
 * with the concepts its capabilities use, which open in the peek; its steps
 * and the rules are on each one's page. With several projects showing, each
 * card says which write it, and one declared more than once has a warning.
 * Each persona has a small card of their own. With `filter`, only what it
 * leaves is on the map. Clicking a card, or a capability's row on one, calls
 * `onOpen` with it.
 */
export function mapItems(state: DocqetState, onOpen: (at: Pick) => void, filter?: MapFilter | null): CanvasItem[] {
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
  const items: CanvasItem[] = productCards(state)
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
      const concepts = conceptsOf(state, feature.capabilities);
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
                capabilities={feature.capabilities.flatMap((cid) => {
                  const c = find(state.capabilities, cid);
                  return c ? [{ id: c.id, ...line(state, c) }] : [];
                })}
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

/* The features' and capabilities' cards: each feature's, then each capability's in no feature. */
const productCards = (state: DocqetState): string[] => [
  ...state.features.map((f) => featureCard(f.id)),
  ...state.capabilities.filter((c) => !c.feature || !find(state.features, c.feature)).map((c) => capabilityCard(c.id)),
];

/* The regions the features are in, with their cards: each area's, then what's in no area, less those with none. */
function areaRegions(state: DocqetState): { area: Area | null; cards: string[] }[] {
  const areaOf = (card: string) => {
    const area = card.startsWith("feature:") ? find(state.features, card.slice("feature:".length))?.area : null;
    return (area && find(state.areas, area)) || null;
  };
  const cards = productCards(state);
  return [...state.areas, null].map((area) => ({ area, cards: cards.filter((c) => areaOf(c) === area) })).filter((r) => r.cards.length);
}

/*
 * Each area as a region behind its features' cards, labelled on one line
 * with its name, the projects that write it when several are showing, and
 * its maturity, worked out from the capabilities in its features. Then, when there's any, a
 * region of what's in no area: features that name none, and capabilities in
 * no feature. A region wraps whichever of its cards are on the map, so one
 * with none drawn has none. Clicking an area's calls `onOpen` with it.
 */
export function mapGroups(state: DocqetState, onOpen: (at: Pick) => void): CanvasGroup[] {
  return areaRegions(state).map(({ area, cards }): CanvasGroup => {
    if (!area)
      return {
        id: areaGroup(null),
        items: cards,
        label: (
          <Box component="span" sx={[ellipsisSx, { flex: "0 1 auto", fontSize: 15, fontWeight: 700, color: "text.secondary" }]}>
            No area
          </Box>
        ),
      };
    return {
      id: areaGroup(area.id),
      items: cards,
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

/* Masonry: each card into whichever of `columns` is shortest so far. Returns how tall it came out. */
function pack(cards: string[], columns: number, x: number, y: number, height: (id: string) => number, positions: Record<string, Pos>) {
  const tops: number[] = Array(columns).fill(y);
  for (const card of cards) {
    const column = tops.indexOf(Math.min(...tops));
    positions[card] = { x: x + column * (SLOT + GAP), y: tops[column] };
    tops[column] += height(card) + GAP;
  }
  return Math.max(...tops) - GAP - y;
}

/* How many personas' cards go side by side before wrapping. */
const PERSONAS_ACROSS = 5;

/*
 * Where each card goes when tidy, of those drawn: the personas first, in
 * rows of their own, in no region, then the areas side by side, wrapping
 * once a row is ACROSS columns wide, what's in none last. Within a region,
 * each feature goes into whichever column is shortest so far.
 */
export function tidyMap(state: DocqetState, sizes: Record<string, Size>): Record<string, Pos> {
  const height = (id: string) => sizes[id]?.h ?? 0;
  const drawn = (id: string) => id in sizes;
  const positions: Record<string, Pos> = {};
  let y = 0;
  const personas = state.personas.map((p) => personaCard(p.id)).filter(drawn);
  for (let i = 0; i < personas.length; i += PERSONAS_ACROSS) {
    const row = personas.slice(i, i + PERSONAS_ACROSS);
    row.forEach((id, n) => (positions[id] = { x: n * (PERSONA_SLOT + GAP), y }));
    y += Math.max(...row.map(height)) + GAP;
  }
  if (personas.length) y += AREA_GAP - GAP;
  let x = 0;
  let used = 0;
  let row = 0;
  for (const region of areaRegions(state)) {
    const cards = region.cards.filter(drawn);
    if (!cards.length) continue;
    const across = Math.min(cards.length, 3);
    if (used && used + across > ACROSS) {
      y += row + AREA_GAP;
      x = used = row = 0;
    }
    const inner = pack(cards, across, x + GROUP_PAD, y + GROUP_HEAD, height, positions);
    row = Math.max(row, GROUP_HEAD + inner + GROUP_PAD);
    x += across * (SLOT + GAP) - GAP + GROUP_PAD * 2 + AREA_GAP;
    used += across;
  }
  return positions;
}
