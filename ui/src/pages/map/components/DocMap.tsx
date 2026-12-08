// docqet:implements capability:see-one-thing-on-a-map component:map-page
import { useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import HubOutlinedIcon from "@mui/icons-material/HubOutlined";
import Box from "@mui/material/Box";
import Dialog from "@mui/material/Dialog";
import useMediaQuery from "@mui/material/useMediaQuery";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import Canvas, { GROUP_HEAD, GROUP_PAD, panelSx, type CanvasGroup, type CanvasItem, type CanvasLink, type Pos, type Size } from "./Canvas";
import { CapabilityCard } from "./CapabilityCard";
import { DocCard } from "./DocCard";
import { FeatureCard } from "./FeatureCard";
import { slotSx } from "./FeatureMap";
import Peek, { PEEK_ROOM } from "./Peek";
import type { Coloring } from "./coloring";
import { KINDS, type MapKind } from "../kinds";
import { DialogBar } from "../../../components/DialogBar";
import { PersonaCard } from "../../../components/Personas";
import { KindIcon } from "../../../components/indexParts";
import { plainText } from "../../../components/markdown/Markdown";
import type { DocKind, PeekAt } from "../../../routes";
import { find, outcomeBearing, refParts, rulesAffected, type Doc, type DocqetState } from "../../../state";

/* The doc a page is about, for its map: the state it's in, its kind and its ID. */
export type DocMapAt = { state: DocqetState; kind: DocKind; id: string };

/* Something related, by its kind and ID. */
type End = { kind: DocKind; id: string };

/* One way the doc relates to others: the verb on its line, read from the doc, such as a persona's "has", the kind at the other end, such as problems, and each of them. */
type Relation = { id: string; verb: string; kind: DocKind; ends: End[] };

/*
 * A doc's own map, over its page: the map page's canvas, slimmed down to the
 * doc at the center and what it's related to around it, a region for each
 * relationship, named for the kind of thing in it, such as Problems, and
 * joined to the doc by a line saying how they're related, such as "has".
 * The cards are the map's own. The problem space and the product sit on the
 * left, and how it's built, the work and the risks on the right, as the side
 * nav orders them; what has nothing on one side is split between both. Cards
 * can be moved and the canvas zoomed as on the map, but nothing is kept:
 * each time it opens, it's tidy and fitted. As on the map, clicking a card
 * peeks at it, and it opens peeking at the doc; the peek leads to its page.
 */
export function DocMap({ at, open, onClose }: { at: DocMapAt; open: boolean; onClose: () => void }) {
  const phone = useMediaQuery((t: Theme) => t.breakpoints.down("sm"));
  const name = nameOf(docOf(at.state, at));
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen={phone}
      fullWidth
      maxWidth="xl"
      aria-label={`Map of ${name}`}
      slotProps={{ paper: { sx: { height: phone ? "100%" : "calc(100% - 64px)", display: "flex", flexDirection: "column", overflow: "hidden" } } }}
    >
      <DialogBar icon={<HubOutlinedIcon />} title={`Map of ${name}`} onClose={onClose} />
      <Box sx={{ position: "relative", flex: 1, minHeight: 0 }}>{open ? <Spread at={at} onGo={onClose} /> : null}</Box>
    </Dialog>
  );
}

const CENTER = "here";
/* How wide the cards are, the doc at the center wider, and how far apart. */
const CARD_W = 260;
const CENTER_W = 300;
const CARD_GAP = 10;
/* Room between the doc and the regions either side, for the lines. */
const AISLE = 140;
/* Room between one region and the next. */
const REGION_GAP = 28;
/* A region with more cards than this lays them in two columns. */
const ONE_COLUMN = 6;

function Spread({ at, onGo }: { at: DocMapAt; onGo: () => void }) {
  const { state } = at;
  const phone = useMediaQuery((t: Theme) => t.breakpoints.down("sm"));
  const clear = useRef<HTMLElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const sides = useMemo(() => sidesOf(relationsOf(state, at), at.kind), [state, at]);
  const relations = [...sides.left, ...sides.right];
  /* What the peek shows, the doc itself to begin with, or null with it closed; and what its standing picks out. */
  const [peek, setPeek] = useState<PeekAt | null>({ kind: at.kind, id: at.id });
  const [coloring, setColoring] = useState<Coloring>("readiness");
  const peeking = (end: End) => peek?.kind === end.kind && peek.id === end.id;

  /* A card peeks at what it is. */
  const open = (end: End) => (e: MouseEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest(".grip, button, a")) return;
    setPeek({ kind: end.kind, id: end.id });
  };
  /* A link in the peek goes on to a page, or to a peek over the page, so the map closes. */
  const onLink = (e: MouseEvent) => {
    if ((e.target as Element).closest("a[href]")) onGo();
  };

  const items: CanvasItem[] = [
    {
      id: CENTER,
      node: (
        <Box sx={[slotSx, centerSx, peeking(at) ? peekedSx : null]} onClick={open(at)}>
          {cardOf(state, at)}
        </Box>
      ),
    },
    ...relations.flatMap((r) =>
      r.ends.map((end) => ({
        id: itemOf(r, end),
        node: (
          <Box sx={[slotSx, { width: CARD_W }, peeking(end) ? peekedSx : null]} onClick={open(end)}>
            {cardOf(state, end)}
          </Box>
        ),
      })),
    ),
  ];
  const groups: CanvasGroup[] = relations.map((r) => ({
    id: groupOf(r),
    items: r.ends.map((end) => itemOf(r, end)),
    label: (
      <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
        <KindIcon kind={r.kind} size={15} />
        <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 15, fontWeight: 700 }}>
          {MANY[r.kind]}
        </Box>
        <Box component="span" sx={{ fontSize: 13, fontWeight: 600, color: "text.disabled" }}>
          {r.ends.length}
        </Box>
      </Box>
    ),
  }));
  const links: CanvasLink[] = relations.map((r) => ({ from: { item: CENTER }, to: [{ item: groupOf(r) }], tone: "selected", label: r.verb }));

  return (
    <>
      <Canvas
        items={items}
        groups={groups}
        links={links}
        tidy={(sizes) => tidy(sides, sizes)}
        clearOf={clear}
        clearRight={peek && !phone ? PEEK_ROOM : 0}
        clearUnder={peek && phone ? sheet : undefined}
      />
      {relations.length ? null : (
        <Box ref={clear} sx={[panelSx, emptySx]}>
          Nothing showing is related to it yet.
        </Box>
      )}
      {peek ? (
        <Box onClick={onLink} sx={{ display: "contents" }}>
          <Peek
            key={`${peek.kind}:${peek.id}`}
            ref={sheet}
            state={state}
            at={peek}
            here={{ kind: at.kind, id: at.id }}
            onClose={() => setPeek(null)}
            coloring={coloring}
            onColoring={setColoring}
          />
        </Box>
      ) : null}
    </>
  );
}

/* A region's ID on the canvas, and a card's in it: the same doc can be in two regions, such as a capability that's in a feature and serves a persona. */
const groupOf = (r: Relation) => `relation:${r.id}`;
const itemOf = (r: Relation, end: End) => `${r.id}|${end.kind}:${end.id}`;

/*
 * Where everything goes: the doc in the middle, and either side its regions
 * one under another, each side centered on it, their cards in a column, or
 * two for a long one, hugging the aisle the lines cross.
 */
function tidy(sides: Sides, sizes: Record<string, Size>): Record<string, Pos> {
  const out: Record<string, Pos> = {};
  const heightOf = (id: string) => sizes[id]?.h ?? 0;
  const column = (relations: Relation[], left: boolean) => {
    let y = 0;
    const placed: Record<string, Pos> = {};
    for (const r of relations) {
      const columns = r.ends.length > ONE_COLUMN ? 2 : 1;
      const width = columns * CARD_W + (columns - 1) * CARD_GAP;
      const x0 = left ? -AISLE - GROUP_PAD - width : CENTER_W + AISLE + GROUP_PAD;
      y += GROUP_HEAD;
      const ids = r.ends.map((end) => itemOf(r, end));
      for (let i = 0; i < ids.length; i += columns) {
        const row = ids.slice(i, i + columns);
        row.forEach((id, c) => (placed[id] = { x: x0 + c * (CARD_W + CARD_GAP), y }));
        y += Math.max(...row.map(heightOf)) + CARD_GAP;
      }
      y += GROUP_PAD - CARD_GAP + REGION_GAP;
    }
    return { placed, height: Math.max(0, y - REGION_GAP) };
  };
  const left = column(sides.left, true);
  const right = column(sides.right, false);
  const tallest = Math.max(left.height, right.height, heightOf(CENTER));
  for (const side of [left, right]) {
    const shift = (tallest - side.height) / 2;
    for (const [id, p] of Object.entries(side.placed)) out[id] = { x: p.x, y: p.y + shift };
  }
  out[CENTER] = { x: 0, y: (tallest - heightOf(CENTER)) / 2 };
  return out;
}

/* ——— What a doc is related to ——— */

/* The kinds in the side nav's order: why, what, how, work, then risks. Where a relationship's kind falls against the doc's says which side it's on. */
const ORDER: DocKind[] = [
  "persona",
  "problem",
  "constraint",
  "area",
  "feature",
  "capability",
  "concept",
  "rule",
  "quality",
  "outcome",
  "mechanism",
  "component",
  "initiative",
  "gap",
  "decision",
  "tradeoff",
];

type Sides = { left: Relation[]; right: Relation[] };

/* Which side each relationship is on: before the doc's own kind on the left, the rest on the right, and the bigger component it's within on the left. With nothing on one side, the first half goes left. */
function sidesOf(relations: Relation[], kind: DocKind): Sides {
  const rank = (k: DocKind) => ORDER.indexOf(k);
  const leftward = (r: Relation) => r.id === "within" || rank(r.kind) < rank(kind);
  let left = relations.filter(leftward);
  let right = relations.filter((r) => !leftward(r));
  if (relations.length > 1 && (!left.length || !right.length)) {
    const half = Math.ceil(relations.length / 2);
    left = relations.slice(0, half);
    right = relations.slice(half);
  }
  return { left, right };
}

const MAP_KINDS = Object.keys(KINDS) as MapKind[];
const isMapKind = (kind: DocKind): kind is MapKind => (MAP_KINDS as string[]).includes(kind);

/*
 * Everything a doc is related to, by relationship, those showing only, and
 * none empty: the map page's relationships for its kind, with what it's
 * within or holds, which the map shows by where cards sit rather than by
 * lines, and the gaps, tradeoffs and open decisions on it, which the map
 * doesn't show. A gap, tradeoff or decision is related to what it's on, and
 * to what waits on what.
 */
function relationsOf(state: DocqetState, at: DocMapAt): Relation[] {
  const { kind, id } = at;
  const of = (id: string, verb: string, target: DocKind, ids: (string | null | undefined)[]): Relation => ({
    id,
    verb,
    kind: target,
    ends: [...new Set(ids.filter((x): x is string => !!x))].map((x) => ({ kind: target, id: x })),
  });
  const risks = (doc: { gaps?: string[]; tradeoffs?: string[]; decisions?: string[] } | undefined) =>
    doc
      ? [
          of("gaps", "has", "gap", doc.gaps ?? []),
          of("tradeoffs", "has", "tradeoff", doc.tradeoffs ?? []),
          of("decisions", "waits on", "decision", doc.decisions ?? []),
        ]
      : [];
  /* What a gap, tradeoff or decision is on: a region for each kind, in the order they're named. */
  const onIt = (on: string[]): Relation[] => {
    const parts = on.map(refParts);
    const kinds = [...new Set(parts.map((p) => p.type as DocKind))];
    return kinds.map((k) =>
      of(
        `on-${k}`,
        "is on",
        k,
        parts.filter((p) => p.type === k).map((p) => p.id),
      ),
    );
  };
  const affected = (affects: string[], type: "gap" | "tradeoff" | "constraint") =>
    affects.filter((ref) => ref.startsWith(`${type}:`)).map((ref) => refParts(ref).id);

  let relations: Relation[] = [];
  if (isMapKind(kind)) relations = KINDS[kind].relationships.map((r) => of(r.id, r.verb, r.target, r.of(state, id)));
  switch (kind) {
    case "area": {
      const area = find(state.areas, id);
      relations = [of("features", "holds", "feature", area?.features ?? []), ...risks(area)];
      break;
    }
    case "feature": {
      const feature = find(state.features, id);
      relations = [
        of("within", "is within", "area", [feature?.area]),
        ...relations,
        of("holds", "holds", "capability", feature?.capabilities ?? []),
        ...risks(feature),
      ];
      break;
    }
    case "capability": {
      const capability = find(state.capabilities, id);
      relations = [of("within", "is within", "feature", [capability?.feature]), ...relations, ...risks(capability)];
      break;
    }
    case "persona":
      relations = [...relations, ...risks(find(state.personas, id))];
      break;
    case "problem":
      relations = [...relations, ...risks(find(state.problems, id))];
      break;
    case "constraint":
      relations = [...relations, ...risks(find(state.constraints, id))];
      break;
    case "rule":
      relations = [...relations, ...risks(find(state.rules, id))];
      break;
    case "mechanism":
      relations = [...relations, ...risks(find(state.mechanisms, id))];
      break;
    case "component":
      relations = [...relations, ...risks(find(state.components, id))];
      break;
    case "gap": {
      const gap = find(state.gaps, id);
      if (gap)
        relations = [
          ...onIt(gap.on),
          of("rules", "falls short of", "rule", rulesAffected(gap)),
          of("constraints", "falls short of", "constraint", affected(gap.affects, "constraint")),
          of(
            "decisions",
            "waits on",
            "decision",
            gap.decisions.map((d) => d.id),
          ),
        ];
      break;
    }
    case "tradeoff": {
      const tradeoff = find(state.tradeoffs, id);
      if (tradeoff)
        relations = [
          ...onIt(tradeoff.on),
          of(
            "decisions",
            "waits on",
            "decision",
            tradeoff.decisions.map((d) => d.id),
          ),
        ];
      break;
    }
    case "decision": {
      const decision = find(state.decisions, id);
      if (decision)
        relations = [
          ...onIt(decision.on),
          of("gaps", "holds up", "gap", affected(decision.affects, "gap")),
          of("tradeoffs", "holds up", "tradeoff", affected(decision.affects, "tradeoff")),
        ];
      break;
    }
    case "quality": {
      relations = [
        of(
          "outcomes",
          "expects",
          "outcome",
          state.outcomes.filter((o) => o.quality.id === id).map((o) => o.id),
        ),
      ];
      break;
    }
    case "outcome": {
      const outcome = find(state.outcomes, id);
      if (outcome) {
        const b = outcomeBearing(state, outcome.outcome);
        const technical = (kind: "mechanism" | "component") => b.metBy.filter((t) => t.kind === kind).map((t) => t.id);
        relations = [
          of("within", "is of", "quality", [outcome.quality.id]),
          of(
            "capabilities",
            "is expected by",
            "capability",
            b.expectedBy.map((e) => e.capability.id),
          ),
          of("mechanisms", "is met by", "mechanism", technical("mechanism")),
          of("components", "is met by", "component", technical("component")),
          of(
            "gaps",
            "is affected by",
            "gap",
            b.gaps.map((g) => g.id),
          ),
          of(
            "tradeoffs",
            "is affected by",
            "tradeoff",
            b.tradeoffs.map((t) => t.id),
          ),
          of(
            "decisions",
            "waits on",
            "decision",
            b.decisions.map((d) => d.id),
          ),
        ];
      }
      break;
    }
  }
  return relations.map((r) => ({ ...r, ends: r.ends.filter((e) => docOf(state, e)) })).filter((r) => r.ends.length);
}

/* What a region of each kind is called. */
const MANY: Record<DocKind, string> = {
  area: "Areas",
  feature: "Features",
  capability: "Capabilities",
  concept: "Concepts",
  persona: "Personas",
  problem: "Problems",
  constraint: "Constraints",
  initiative: "Initiatives",
  mechanism: "Mechanisms",
  component: "Components",
  rule: "Rules",
  gap: "Gaps",
  decision: "Open decisions",
  tradeoff: "Tradeoffs",
  quality: "Qualities",
  outcome: "Expected outcomes",
};

/* ——— Cards ——— */

/* Every doc of a kind that's showing. */
function listOf(state: DocqetState, kind: DocKind): Doc[] {
  const lists: Record<DocKind, Doc[]> = {
    area: state.areas,
    feature: state.features,
    capability: state.capabilities,
    concept: state.concepts,
    persona: state.personas,
    problem: state.problems,
    constraint: state.constraints,
    initiative: state.initiatives,
    mechanism: state.mechanisms,
    component: state.components,
    rule: state.rules,
    gap: state.gaps,
    decision: state.decisions,
    tradeoff: state.tradeoffs,
    quality: state.qualities,
    outcome: state.outcomes,
  };
  return lists[kind];
}

const docOf = (state: DocqetState, end: End): Doc | undefined => find(listOf(state, end.kind), end.id);

/* A doc's name as plain text: a gap's, tradeoff's or decision's can hold Markdown. */
const nameOf = (doc: Doc | undefined) => (doc ? plainText(doc.name) : "");

/* A doc as the map page draws it: a persona, capability or feature on its own card, anything else as a small card with its kind's mark. */
function cardOf(state: DocqetState, end: End): ReactNode {
  if (end.kind === "persona") {
    const persona = find(state.personas, end.id);
    if (persona) return <PersonaCard state={state} persona={persona} />;
  }
  if (end.kind === "capability") {
    const capability = find(state.capabilities, end.id);
    if (capability) return <CapabilityCard grip name={capability.name} level={capability.stability} />;
  }
  if (end.kind === "feature") {
    const feature = find(state.features, end.id);
    if (feature) {
      const capabilities = feature.capabilities.flatMap((id) => {
        const c = find(state.capabilities, id);
        return c ? [{ id: c.id, name: c.name, level: c.stability }] : [];
      });
      return <FeatureCard grip name={feature.name} maturity={feature.maturity} capabilities={capabilities} rows={false} />;
    }
  }
  return <DocCard kind={end.kind} name={nameOf(docOf(state, end))} />;
}

/* The doc at the center: wider, and edged in the accent. */
const centerSx: SystemStyleObject<Theme> = {
  width: CENTER_W,
  "& > .MuiCard-root": { borderColor: "primary.main" },
};

/* What the peek shows: lit as what's open in the map's peek is. */
const peekedSx: SystemStyleObject<Theme> = {
  "& > .MuiCard-root, &:hover:not(:has(li[data-capability]:hover, button:hover)) > .MuiCard-root": {
    borderColor: "primary.main",
    boxShadow: (t) => t.vars.palette.lit.ring,
  },
};

/* Said over the canvas when nothing is related. */
const emptySx: SystemStyleObject<Theme> = {
  position: "absolute",
  top: 16,
  left: "50%",
  transform: "translateX(-50%)",
  px: 1.5,
  py: 0.75,
  fontSize: 13,
  color: "text.secondary",
  whiteSpace: "nowrap",
};
