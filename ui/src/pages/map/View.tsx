// docqet:implements capability:view-the-map component:map-page
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme, type Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import FilterListRoundedIcon from "@mui/icons-material/FilterListRounded";
import Canvas, { panelSx, type Anchor, type CanvasHandle, type CanvasLink } from "./components/Canvas";
import { mapGroups, mapItems, tidyMap } from "./components/FeatureMap";
import Peek, { PEEK_ROOM, PICK_KINDS, linkSx } from "./components/Peek";
import { COLORINGS, quarterId, readColoring, writeColoring, type Coloring } from "./components/coloring";
import { navigate, useLocation, withParam } from "../../routes";
import {
  READINESS_BANDS,
  RISK_BANDS,
  areaGroup,
  capabilityCard,
  featureCard,
  filterBy,
  find,
  pickList,
  personaCard,
  pickName,
  shownInUrl,
  targetOf,
  type DocqetState,
  type Pick,
  type RiskBand,
} from "../../state";
import { Ring } from "../../components/ring/Ring";
import { MATURITY_BANDS } from "../../components/maturity/maturity";
import { RiskBars } from "../../components/risk/RiskScore";
import { STABILITY_LEVEL_IDS, levelColor } from "../../components/stability/stability";
import { Pie } from "../../components/ring/Pie";
import { readinessColor } from "../../components/Readiness";

/*
 * The map: what the projects showing define, on a canvas, features in their
 * areas with their capabilities on them, and the personas above. It answers
 * how everything fits together. Lines join personas and the capabilities
 * they use, from the card or row hovered and the one selected, and whichever
 * has none is dimmed. Clicking something peeks at it in a slim panel, which
 * leads to its page; the filters set there show across the top, under what
 * the cards are colored by. That and where the cards sit are this browser's
 * own, for each product: the coloring under `product`, and the cards under
 * `layoutKey`.
 */
export default function MapPage({ state, product, layoutKey }: { state: DocqetState; product: string; layoutKey: string }) {
  const header = useRef<HTMLDivElement>(null);
  /* On a phone, the peek is a sheet across the bottom rather than a panel at the right. */
  const phone = useMediaQuery(useTheme().breakpoints.down("sm"), { noSsr: true });
  const sheet = useRef<HTMLElement>(null);
  useEffect(() => {
    document.title = "Map · Docqet";
  }, []);
  const canvas = useRef<CanvasHandle>(null);
  const { search } = useLocation();
  /*
   * What the peek shows, or null with it closed, and whether the map moves to
   * it: not for something clicked on the map, since it's already in view.
   */
  const [peekAt, setPeekAt] = useState<{ pick: Pick; move: boolean } | null>(null);
  const peek = peekAt?.pick ?? null;
  const openHere = useCallback((pick: Pick) => setPeekAt({ pick, move: false }), []);
  const close = useCallback(() => setPeekAt(null), []);
  /*
   * What the map is filtered to: it shows only what any of these covers.
   * Filters are set from the peek, for what it's showing, and removed from
   * the bar at the top. Those from projects not showing drop out.
   */
  const [chosenFilters, setFilters] = useState<Pick[]>([]);
  const filters = useMemo(() => chosenFilters.filter((f) => isPick(state, f)), [chosenFilters, state]);
  const same = (a: Pick, b: Pick) => a.kind === b.kind && a.id === b.id;
  const toggleFilter = (pick: Pick) => setFilters((fs) => (fs.some((f) => same(f, pick)) ? fs.filter((f) => !same(f, pick)) : [...fs, pick]));
  const filtered = useMemo(() => filterBy(state, filters), [state, filters]);
  const items = useMemo(() => mapItems(state, openHere, filtered), [state, openHere, filtered]);
  const groups = useMemo(() => mapGroups(state, openHere), [state, openHere]);
  /* Open something and bring it into view. When the filter hides all of it, the filter is cleared. A region shows while any of its cards do. */
  const open = (pick: Pick) => {
    setPeekAt({ pick, move: true });
    const drawn = new Set(items.map((i) => i.id));
    const visible = (id: string) => {
      const group = groups.find((g) => g.id === id);
      return group ? group.items.some((card) => drawn.has(card)) : drawn.has(id);
    };
    if (filtered && !targetOf(state, pick).items.some(visible)) setFilters([]);
  };
  /* An address asking to show something, as `/map?show=<kind>:<id>`, opens it in the peek, then forgets having been asked. */
  const openShown = useEffectEvent(() => {
    const asked = shownInUrl();
    if (!asked) return;
    if (isPick(state, asked)) open(asked);
    navigate(withParam("show", null), true);
  });
  // The address is outside React: opening what it names keeps the peek in step with it.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => openShown(), [search]);
  /* Whatever the peek opens, the map focuses on, once the canvas has drawn it. */
  const focusPeek = useEffectEvent(() => {
    if (!peekAt?.move) return;
    const t = targetOf(state, peekAt.pick);
    canvas.current?.show(t.items, t.row);
  });
  useEffect(() => focusPeek(), [peek?.kind, peek?.id]);

  /* What the cards are colored by, which this browser remembers for the product. */
  const [coloring, setColoring] = useState<Coloring>(() => readColoring(product));
  const colorBy = (next: Coloring) => {
    setColoring(next);
    writeColoring(product, next);
  };
  /* A concept the peek has open, which has no card: the capabilities that use it are lit. */
  const litBy = peek?.kind === "concept" ? peek : null;
  const lit = useMemo(() => (litBy ? (find(state.concepts, litBy.id)?.capabilities ?? []) : []), [state, litBy]);
  const showing = state.projects.map((o) => o.id).join(",");

  /* The card or row the pointer is over. A phone has no pointer to hover with, so only what's selected draws lines there. */
  const [hovered, setHovered] = useState<Pick | null>(null);
  const onHover = useCallback((at: Anchor | null) => setHovered(at ? pickAt(at) : null), []);
  /* Lines from what the peek has open, and from what's hovered, to who uses it or what they use. */
  const links = useMemo(() => {
    const isPeek = hovered && peek && hovered.kind === peek.kind && hovered.id === peek.id;
    return [linkFrom(state, peek, "selected"), isPeek ? null : linkFrom(state, hovered, "hover")].filter((l) => l !== null);
  }, [state, peek, hovered]);
  /* The personas who use nothing, and the capabilities nobody uses. */
  const dimmed = useMemo(() => {
    const all: Pick[] = [
      ...state.personas.map((p) => ({ kind: "persona" as const, id: p.id })),
      ...state.capabilities.map((c) => ({ kind: "capability" as const, id: c.id })),
    ];
    return all.filter((at) => !usesOf(state, at).length).flatMap((at) => anchorOf(state, at) ?? []);
  }, [state]);

  return (
    <>
      <Canvas
        ref={canvas}
        items={items}
        groups={groups}
        tidy={(sizes) => tidyMap(state, sizes)}
        storageKey={`docqet.layout.v6:${layoutKey}`}
        clearOf={header}
        clearRight={peek && !phone ? PEEK_ROOM : 0}
        clearUnder={peek && phone ? sheet : undefined}
        fitKey={`${showing}|${filters.map((f) => `${f.kind}:${f.id}`).join(",")}`}
        links={links}
        onHover={phone ? undefined : onHover}
        sx={[
          coloringSx(coloring),
          dimSx(dimmed),
          litSx(lit),
          focusSx(peek),
          endsSx(links.flatMap((l) => l.to)),
          filtered ? fadedSx(filtered.capabilities) : null,
        ]}
      />
      <Box ref={header} sx={[topSx, peek ? { right: { sm: PEEK_ROOM } } : null]}>
        <ColorByBar coloring={coloring} onColoring={colorBy} />
        {filters.length ? <FilterBar state={state} filters={filters} onOpen={open} onRemove={toggleFilter} onClear={() => setFilters([])} /> : null}
      </Box>
      {peek ? (
        <Peek
          key={`${peek.kind}:${peek.id}`}
          ref={sheet}
          state={state}
          at={peek}
          onClose={close}
          filtering={filters.some((f) => same(f, peek))}
          onFilter={() => toggleFilter(peek)}
          coloring={coloring}
          onColoring={colorBy}
        />
      ) : null}
    </>
  );
}

/* What a persona uses, or who uses a capability, of those showing. Nothing for any other kind. */
function usesOf(state: DocqetState, at: Pick): Pick[] {
  const uses: Pick[] =
    at.kind === "persona"
      ? (find(state.personas, at.id)?.capabilities ?? []).map((id) => ({ kind: "capability", id }))
      : at.kind === "capability"
        ? (find(state.capabilities, at.id)?.usedBy ?? []).map((id) => ({ kind: "persona", id }))
        : [];
  return uses.filter((u) => isPick(state, u));
}

/* Where a persona or a capability is on the canvas: its card, or a capability's row on its feature's. Null for any other kind. */
function anchorOf(state: DocqetState, at: Pick): Anchor | null {
  if (at.kind === "persona") return { item: personaCard(at.id) };
  if (at.kind !== "capability") return null;
  const feature = find(state.capabilities, at.id)?.feature;
  return feature && find(state.features, feature) ? { item: featureCard(feature), row: at.id } : { item: capabilityCard(at.id) };
}

/* The persona or capability a card or row on the canvas is, or null for a feature's card. */
function pickAt(anchor: Anchor): Pick | null {
  if (anchor.row) return { kind: "capability", id: anchor.row };
  const at = anchor.item.indexOf(":");
  const kind = anchor.item.slice(0, at);
  return kind === "persona" || kind === "capability" ? { kind, id: anchor.item.slice(at + 1) } : null;
}

/* Lines from a persona to what they use, or from a capability to who uses it, or null for anything else. */
function linkFrom(state: DocqetState, at: Pick | null, tone: CanvasLink["tone"]): CanvasLink | null {
  const from = at ? anchorOf(state, at) : null;
  if (!at || !from) return null;
  return { from, to: usesOf(state, at).flatMap((u) => anchorOf(state, u) ?? []), tone };
}

/*
 * Across the top of the canvas: what the cards are colored by, and the
 * filters, if any. The canvas fits its content below it. With the peek open
 * at the right, it stops short of it.
 */
const topSx: SystemStyleObject<Theme> = {
  position: "absolute",
  top: 12,
  left: 12,
  right: 12,
  display: "flex",
  flexWrap: "wrap",
  alignItems: "flex-start",
  gap: 1,
  pointerEvents: "none",
  zIndex: 4,
  "& > *": { pointerEvents: "auto" },
};

/*
 * The styles below are the canvas's, from the page: rules rather than props,
 * so the cards don't rebuild when what's lit or shown changes.
 */

/* Each exposure band's color: its verdict's. */
const BAND_COLOR: Record<RiskBand["id"], (t: Theme) => string> = {
  acceptable: (t) => t.vars.palette.text.disabled,
  tolerable: (t) => t.vars.palette.impact.inconvenient,
  unacceptable: (t) => t.vars.palette.error.main,
};

/*
 * Each coloring tints rows, and the cards of capabilities in no feature, by its
 * own data attribute on them (see `line` in FeatureMap), each value in its
 * color: a bar at the left, and a wash unless `bare`. Tinted under the card's
 * own background, and at a lower specificity than hovering or what the peek
 * has open, which stay on top. Nothing to tint by, such as a draft, no tint.
 */
function tints(attr: string, values: { id: string; color: (t: Theme) => string; bare?: boolean }[]): SystemStyleObject<Theme> {
  return Object.fromEntries(
    values.map((v) => [
      `& li:where([${attr}="${v.id}"]), & .slot:where([${attr}="${v.id}"]) > .MuiCard-root`,
      {
        boxShadow: (t: Theme) => `inset 3px 0 ${v.color(t)}`,
        backgroundImage: (t: Theme) => {
          if (v.bare) return "none";
          const tint = `color-mix(in srgb, ${v.color(t)} 13%, transparent)`;
          return `linear-gradient(${tint}, ${tint})`;
        },
      },
    ]),
  );
}

/*
 * By coloring: readiness by its quarter, in its own colors, each the middle of
 * its quarter; maturity by each capability's level, in the level's color;
 * exposure by its band, low exposure getting the bar alone.
 */
const TINTS: Record<Coloring, SystemStyleObject<Theme>> = {
  readiness: tints(
    "data-readiness",
    READINESS_BANDS.map((b) => ({ id: quarterId(b), color: readinessColor(b.from + 12.5) })),
  ),
  stability: tints(
    "data-level",
    STABILITY_LEVEL_IDS.map((id) => ({ id, color: (t: Theme) => t.vars.palette.stability[id] })),
  ),
  risk: tints(
    "data-risk-band",
    RISK_BANDS.map((b) => ({ id: b.id, color: BAND_COLOR[b.id], bare: b.id === "acceptable" })),
  ),
};

/*
 * Each coloring shows only its own marks on the canvas, and tints by its own.
 * The peek shows all three, and a persona's readiness always shows on their
 * card. Nothing to show, such as no gaps or only drafts, takes no room.
 */
function coloringSx(coloring: Coloring): SystemStyleObject<Theme> {
  const hidden = COLORINGS.filter((l) => l.id !== coloring).map((l) => `& .shows-${l.id}`);
  return {
    "& .shows-risk:empty": { display: "none" },
    [hidden.join(", ")]: { display: "none !important" },
    ...TINTS[coloring],
  };
}

/*
 * While a concept is lit, the capabilities that use it are lit on the
 * canvas, rows and cards alike, in its color, so where it matters can be
 * seen at a glance.
 */
function litSx(ids: string[]): SystemStyleObject<Theme> | null {
  if (!ids.length) return null;
  const color = "concept";
  const rows = ids.map((id) => `& li[data-capability="${CSS.escape(id)}"]`).join(",");
  const cards = ids.map((id) => `& .slot[data-capability="${CSS.escape(id)}"]`).join(",");
  return {
    [rows]: { bgcolor: `${color}.soft`, boxShadow: (t: Theme) => `inset 3px 0 ${t.vars.palette[color].main}` },
    [cards]: { borderRadius: "10px", outline: (t: Theme) => `2px solid ${t.vars.palette[color].main}`, outlineOffset: "2px" },
  };
}

/*
 * What the peek has open is lit on the map just as it is while hovered: a
 * area's region, a feature's card, or a capability's rows and cards. Its
 * look is the hover rules' in FeatureMap and Canvas.
 */
const LIT: SystemStyleObject<Theme> = { borderColor: "primary.main", boxShadow: (t) => t.vars.palette.lit.ring };
const LIT_ROW: SystemStyleObject<Theme> = { bgcolor: "lit.row", boxShadow: (t) => `inset 3px 0 ${t.vars.palette.primary.main}` };
function focusSx(at: Pick | null): SystemStyleObject<Theme> | null {
  if (!at || at.kind === "concept") return null;
  const id = CSS.escape(at.id);
  if (at.kind === "persona") return { [`& .slot[data-persona="${id}"] > .MuiCard-root`]: LIT };
  if (at.kind === "area") return { [`& .group[data-id="${CSS.escape(areaGroup(at.id))}"]`]: LIT };
  if (at.kind === "feature") return { [`& .slot[data-feature="${id}"] > .MuiCard-root`]: LIT };
  return { [`& .slot[data-capability="${id}"] > .MuiCard-root`]: LIT, [`& li[data-capability="${id}"]`]: LIT_ROW };
}

/* A card on the canvas. */
const cardSelector = (a: Anchor) => `& .item[data-id="${CSS.escape(a.item)}"] > .slot > .MuiCard-root`;

/* The cards and rows at the other ends of the lines drawn: lit as what the peek has open is, so they stand out. */
function endsSx(anchors: Anchor[]): SystemStyleObject<Theme> | null {
  if (!anchors.length) return null;
  const rows = anchors.filter((a) => a.row).map((a) => `& .item[data-id="${CSS.escape(a.item)}"] li[data-capability="${CSS.escape(a.row!)}"]`);
  const cards = anchors.filter((a) => !a.row).map(cardSelector);
  return {
    ...(rows.length ? { [rows.join(",")]: { ...LIT_ROW, opacity: 1 } } : {}),
    ...(cards.length ? { [cards.join(",")]: { ...LIT, opacity: 1 } } : {}),
  };
}

/* The cards and rows of personas and capabilities with no lines: faded, so what's missing shows at a glance. */
function dimSx(anchors: Anchor[]): SystemStyleObject<Theme> | null {
  if (!anchors.length) return null;
  const rows = anchors.filter((a) => a.row).map((a) => `& .item[data-id="${CSS.escape(a.item)}"] li[data-capability="${CSS.escape(a.row!)}"]`);
  const cards = anchors.filter((a) => !a.row).map(cardSelector);
  const faded = { opacity: 0.45 };
  return { ...(rows.length ? { [rows.join(",")]: faded } : {}), ...(cards.length ? { [cards.join(",")]: faded } : {}) };
}

/* While the map is filtered, the capabilities on a card left on it that nothing filtered to covers are faded. */
function fadedSx(capabilities: Set<string>): SystemStyleObject<Theme> {
  const rows = [...capabilities].map((id) => `& li[data-capability="${CSS.escape(id)}"]`).join(",");
  return { "& li[data-capability]": { opacity: 0.38 }, ...(rows ? { [rows]: { opacity: 1 } } : {}) };
}

/* Whether a pick names something showing. */
function isPick(state: DocqetState, pick: Pick): boolean {
  return pickList(state, pick.kind).some((d) => d.id === pick.id);
}

/* The rings and pies in a coloring's legend, each filled to the top of its band. */
const LEGEND_RING = 14;

/*
 * What the map is colored by, floating over the top left of the canvas: one
 * at a time, as a segmented control, with what each color means beside it.
 * It's how things are shown, not which, so it's never called a scope.
 */
function ColorByBar({ coloring, onColoring }: { coloring: Coloring; onColoring: (coloring: Coloring) => void }) {
  return (
    <Box
      sx={[panelSx, { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 10px", p: "4px 6px 4px 10px", maxWidth: "100%" }]}
      data-no-pan
      role="group"
      aria-label="Color the map by"
    >
      <Box component="span" sx={{ fontSize: 12.5, color: "text.secondary" }}>
        Color by
      </Box>
      <Box
        component="span"
        sx={{
          display: "inline-flex",
          p: "2px",
          gap: "2px",
          borderRadius: "6px",
          bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 5%, transparent)`,
        }}
      >
        {COLORINGS.map((l) => (
          <Tooltip key={l.id} title={l.tip}>
            <Box component="button" type="button" sx={choiceSx} aria-pressed={coloring === l.id} onClick={() => onColoring(l.id)}>
              {l.label}
            </Box>
          </Tooltip>
        ))}
      </Box>
      <Box component="span" sx={legendSx}>
        {coloring === "readiness"
          ? READINESS_BANDS.map((b) => (
              <span key={b.name}>
                <Pie percent={b.from + 25} size={LEGEND_RING} sx={{ color: readinessColor(b.from + 12.5) }} />
                {b.name}
              </span>
            ))
          : coloring === "risk"
            ? RISK_BANDS.map((b) => (
                <span key={b.id}>
                  <RiskBars verdict={b.id} size="small" />
                  {b.name}
                </span>
              ))
            : STABILITY_LEVEL_IDS.map((id, n) => (
                <span key={id}>
                  <Ring percent={(n + 1) * 25} size={LEGEND_RING} sx={levelColor(id)} />
                  {MATURITY_BANDS[id]}
                </span>
              ))}
      </Box>
    </Box>
  );
}

/* One of the coloring bar's choices. */
const choiceSx: SystemStyleObject<Theme> = {
  font: "inherit",
  fontSize: 12.5,
  fontWeight: 550,
  height: 26,
  px: 1.25,
  color: "text.secondary",
  bgcolor: "transparent",
  border: 0,
  borderRadius: "4px",
  cursor: "pointer",
  "&:hover:not(:disabled)": { color: "text.primary" },
  "&[aria-pressed=true]": { color: "primary.main", bgcolor: "background.paper", boxShadow: 1 },
};

/* What each color means. */
const legendSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "4px 12px",
  fontSize: 12,
  color: "text.secondary",
  "& > span": { display: "inline-flex", alignItems: "center", gap: "5px" },
};

/*
 * The filters the map has, as a row of its own across the top of the
 * canvas, under the coloring bar: each one's name, which peeks at it, and its ×,
 * which takes it away, or all of them. Filters are only set from the peek,
 * for what it's showing.
 */
function FilterBar({
  state,
  filters,
  onOpen,
  onRemove,
  onClear,
}: {
  state: DocqetState;
  filters: Pick[];
  onOpen: (at: Pick) => void;
  onRemove: (pick: Pick) => void;
  onClear: () => void;
}) {
  return (
    <Box
      sx={[
        panelSx,
        {
          flex: "1 0 100%",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 0.75,
          p: "6px 10px",
          borderColor: (t) => `color-mix(in srgb, ${t.vars.palette.primary.main} 35%, ${t.vars.palette.divider})`,
        },
      ]}
      data-no-pan
      role="region"
      aria-label="Filters"
    >
      <FilterListRoundedIcon sx={{ fontSize: 17, color: "text.secondary" }} />
      <Box component="span" sx={{ fontSize: 12.5, color: "text.secondary", mr: "2px" }}>
        Showing only
      </Box>
      {filters.map((f) => (
        <Box
          key={`${f.kind}:${f.id}`}
          component="span"
          sx={{
            display: "inline-flex",
            alignItems: "center",
            maxWidth: "100%",
            borderRadius: 999,
            bgcolor: "surface.accentSoft",
            border: 1,
            borderColor: (t) => `color-mix(in srgb, ${t.vars.palette.primary.main} 30%, transparent)`,
          }}
        >
          <Tooltip title={`${PICK_KINDS[f.kind].one}: peek at it`}>
            <Box component="button" type="button" sx={chipNameSx} onClick={() => onOpen(f)}>
              {PICK_KINDS[f.kind].icon(15)}
              {pickName(state, f)}
            </Box>
          </Tooltip>
          <Box component="button" type="button" sx={chipRemoveSx} aria-label={`Stop filtering to ${pickName(state, f)}`} onClick={() => onRemove(f)}>
            <CloseRoundedIcon sx={{ fontSize: 14 }} />
          </Box>
        </Box>
      ))}
      {filters.length > 1 ? (
        <Box component="button" type="button" sx={[linkSx, { ml: 0.5, fontSize: 12.5 }]} onClick={onClear}>
          Clear filters
        </Box>
      ) : null}
    </Box>
  );
}

/* A filter's name, which peeks at it. */
const chipNameSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  gap: "5px",
  minWidth: 0,
  p: "3px 4px 3px 9px",
  border: 0,
  bgcolor: "transparent",
  font: "inherit",
  fontSize: 13,
  fontWeight: 550,
  color: "text.primary",
  textAlign: "left",
  cursor: "pointer",
  "&:hover": { textDecoration: "underline" },
};

/* A filter's ×. */
const chipRemoveSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  p: "4px 7px 4px 3px",
  border: 0,
  bgcolor: "transparent",
  color: "text.secondary",
  cursor: "pointer",
  "&:hover": { color: "text.primary" },
};
