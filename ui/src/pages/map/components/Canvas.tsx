import {
  useCallback,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type CSSProperties,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import { keyframes, type SxProps, type Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { Grip } from "../../../components/Grip";

const MIN_ZOOM = 0.3;
const MAX_ZOOM = 1.6;
/* How far apart the background's dots are, at 100%. */
const DOT = 22;
/* Room around the content when fitting it, and below the floating header. */
const PAD = 40;
/* How far a press moves before it's a drag rather than a click. */
const DRAG_FROM = 3;
/* How small a region can be resized to, though never smaller than around its cards. */
const MIN_GROUP = 160;
/* How long the camera takes to glide to a card, and how long the card stays lit. */
const GLIDE_MS = 320;
const FLASH_MS = 1800;

export type Pos = { x: number; y: number };
export type Size = { w: number; h: number };
export type CanvasItem = { id: string; node: ReactNode };
/*
 * A region drawn behind some of the cards, such as an area behind its
 * features. It wraps wherever its cards are, so it stretches to follow one
 * dragged away, and can be resized larger than that. Dragging its grip moves
 * it with its cards. `label` sits in the room above them, and clicking the
 * region calls `onOpen`. `parts` are the groups inside it, such as the
 * components within a bigger one: it wraps them too, with room above for
 * their labels, so they come after it in `groups`, and its `items` include
 * theirs, so they move with it.
 */
export type CanvasGroup = { id: string; items: string[]; label: ReactNode; onOpen?: () => void; parts?: string[] };
/*
 * Where a line ends: a card or a group, by its ID, or with `row`, the row in
 * a card whose `data-capability` is that, such as one capability on a
 * feature's card.
 */
export type Anchor = { item: string; row?: string };
/* Lines from one card or row to others: solid for what's selected, dashed for what's hovered. `label`, such as how they're related, sits on each line, halfway along. */
export type CanvasLink = { from: Anchor; to: Anchor[]; tone: "selected" | "hover"; label?: string };
/* The room a group leaves around its cards, and above them for its label. */
export const GROUP_PAD = 18;
export const GROUP_HEAD = 44;

type Box = { x: number; y: number; w: number; h: number };

type View = { x: number; y: number; zoom: number };

/* Which edges a resize handle moves: -1 the left or top, 1 the right or bottom. */
const EDGES: Record<string, [number, number]> = {
  n: [0, -1],
  ne: [1, -1],
  e: [1, 0],
  se: [1, 1],
  s: [0, 1],
  sw: [-1, 1],
  w: [-1, 0],
  nw: [-1, -1],
};
const RESIZE_CURSORS: Record<string, string> = {
  n: "ns-resize",
  s: "ns-resize",
  e: "ew-resize",
  w: "ew-resize",
  ne: "nesw-resize",
  sw: "nesw-resize",
  nw: "nwse-resize",
  se: "nwse-resize",
};

/* A press on the canvas, until it's let go: it pans, or moves a card or a group by its grip, or resizes a group. */
type Gesture = { sx: number; sy: number; moved: boolean } & (
  | { kind: "pan"; from: View }
  | { kind: "card"; id: string; from: Pos }
  | { kind: "group"; id: string; from: Record<string, Pos>; box?: Box }
  | { kind: "resize"; id: string; edge: string; box: Box }
);

/* What the page can ask of the canvas. */
export type CanvasHandle = {
  /*
   * Bring cards or groups into view, all of them together, and light them up
   * for a moment, and with `row`, the elements inside them that match, such
   * as one capability in a feature. Those not on the map are left out.
   */
  show: (ids: string[], row?: string) => void;
};
/* `groups` are the regions resized, each at least this box. */
type Saved = { positions: Record<string, Pos>; groups?: Record<string, Box>; view?: View };

/* How far down the frame the content has to stay below `over`, such as a bar floating over its top, or 0 with none. */
const clearBelow = (frame: HTMLElement, over: HTMLElement | null) =>
  over ? Math.max(0, over.getBoundingClientRect().bottom - frame.getBoundingClientRect().top) : 0;

/* How far up the frame the content has to stay above `under`, such as a sheet over its bottom, or 0 with none. */
const clearAbove = (frame: HTMLElement, under: HTMLElement | null) =>
  under ? Math.max(0, frame.getBoundingClientRect().bottom - under.getBoundingClientRect().top) : 0;

const clamp = (zoom: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

/*
 * A canvas of cards: drag a card or a group by its grip to move it, drag a
 * group's edge to resize it, and click either to open it. Drag anywhere
 * else, or scroll, to move around; Ctrl/⌘ + scroll or a pinch zooms around the
 * pointer, and the buttons and + - 0 zoom around the middle or fit
 * everything in view. Tidy puts every card back where `tidy` lays it out.
 *
 * Where the cards are and where the canvas is looking are kept in this
 * browser's localStorage under `storageKey`, so they survive a reload. Only
 * this browser sees them, and a card with no saved place goes where `tidy`
 * puts it. Without `storageKey` nothing is kept, and it opens with
 * everything fitted in view. Fitting keeps the content below `clearOf`, the header floating
 * over the top of it. Through `ref`, the page can bring a card into view.
 * `groups` are regions behind cards, each wrapping its own, and `show` can
 * bring one of them into view too. `links` draws lines from a card or a row in
 * one to each of some others, under the cards, such as from a persona to what
 * serves them, and `onHover` says which card or row the pointer is over.
 * `sx` is the page's styles for what's on the canvas, such as which marks a
 * coloring shows or what's lit, so they change without the cards rebuilding.
 */
export default function Canvas({
  items,
  groups = [],
  tidy,
  storageKey,
  clearOf,
  fitKey,
  links = NO_LINKS,
  onHover,
  clearRight = 0,
  clearUnder,
  sx,
  ref,
}: {
  items: CanvasItem[];
  groups?: CanvasGroup[];
  tidy: (sizes: Record<string, Size>) => Record<string, Pos>;
  storageKey?: string;
  clearOf: RefObject<HTMLElement | null>;
  /* When this changes, such as when a filter does, everything left is fitted into view. */
  fitKey?: string;
  /* Lines from cards or rows to others. Those not on the map are left out. */
  links?: CanvasLink[];
  /* Called with the card or row the pointer moves onto, or null as it leaves them. */
  onHover?: (at: Anchor | null) => void;
  /* How much of the frame's right edge a panel floating over it covers, so what's shown is centered in the rest. */
  clearRight?: number;
  /* A panel floating over the frame's bottom, such as a sheet on a phone, so what's shown is centered above it. */
  clearUnder?: RefObject<HTMLElement | null>;
  sx?: SxProps<Theme>;
  ref?: Ref<CanvasHandle>;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<string, HTMLDivElement>());
  const gesture = useRef<Gesture | null>(null);
  /* Set as a drag ends, so the click its release makes doesn't open what's under it. */
  const dragged = useRef(false);

  const [saved] = useState<Saved>(() => (storageKey ? readSaved(storageKey) : { positions: {} }));
  const [view, setView] = useState<View>(saved.view ?? { x: PAD, y: PAD, zoom: 1 });
  const [moved, setMoved] = useState<Record<string, Pos>>(saved.positions);
  const [resized, setResized] = useState<Record<string, Box>>(saved.groups ?? {});
  const [sizes, setSizes] = useState<Record<string, Size> | null>(null);
  /* What's being dragged now, for its look and the cursor. */
  const [active, setActive] = useState<{ kind: Gesture["kind"]; id?: string; edge?: string } | null>(null);
  /* The card moved last sits on top, and the group moved last over the other groups and their cards. */
  const [top, setTop] = useState<string | null>(null);
  const [topGroup, setTopGroup] = useState<string | null>(null);
  /* The cards just brought into view, lit up for a moment. */
  const [flash, setFlash] = useState<string[]>([]);
  const viewNow = useRef(view);
  viewNow.current = view;
  const glide = useRef(0);

  const tidied = sizes ? tidy(sizes) : null;
  const place = (id: string): Pos => moved[id] ?? tidied?.[id] ?? { x: 0, y: 0 };

  /* A group's box: around those of its cards and parts that are drawn, and at least as large as it was resized to, or null with none drawn. */
  const groupBox = useCallback(
    (group: CanvasGroup, positions: (id: string) => Pos, own: Record<string, Box> = resized): Box | null => {
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      for (const id of group.items) {
        const s = sizes?.[id];
        if (!s) continue;
        const p = positions(id);
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x + s.w);
        maxY = Math.max(maxY, p.y + s.h);
      }
      if (minX === Infinity) return null;
      minX -= GROUP_PAD;
      minY -= GROUP_HEAD;
      maxX += GROUP_PAD;
      maxY += GROUP_PAD;
      for (const id of group.parts ?? []) {
        const part = groups.find((g) => g.id === id);
        const b = part ? groupBox(part, positions, own) : null;
        if (!b) continue;
        minX = Math.min(minX, b.x - GROUP_PAD);
        minY = Math.min(minY, b.y - GROUP_HEAD);
        maxX = Math.max(maxX, b.x + b.w + GROUP_PAD);
        maxY = Math.max(maxY, b.y + b.h + GROUP_PAD);
      }
      const r = own[group.id];
      if (r) {
        minX = Math.min(minX, r.x);
        minY = Math.min(minY, r.y);
        maxX = Math.max(maxX, r.x + r.w);
        maxY = Math.max(maxY, r.y + r.h);
      }
      return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
    },
    [sizes, resized, groups],
  );

  /* The box around every card and group, in canvas coordinates. */
  const bounds = useCallback(
    (positions: (id: string) => Pos, own?: Record<string, Box>) => {
      if (!sizes || !items.length) return null;
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      const add = (b: Box) => {
        minX = Math.min(minX, b.x);
        minY = Math.min(minY, b.y);
        maxX = Math.max(maxX, b.x + b.w);
        maxY = Math.max(maxY, b.y + b.h);
      };
      for (const { id } of items) {
        const s = sizes[id] ?? { w: 0, h: 0 };
        add({ ...positions(id), ...s });
      }
      for (const group of groups) {
        const b = groupBox(group, positions, own);
        if (b) add(b);
      }
      return { minX, minY, width: maxX - minX, height: maxY - minY };
    },
    [items, groups, sizes, groupBox],
  );

  /* Where a card or a group is now, or null if it isn't drawn. */
  const boxOf = (id: string): Box | null => {
    const s = sizes?.[id];
    if (s) return { ...place(id), ...s };
    const group = groups.find((g) => g.id === id);
    return group ? groupBox(group, place) : null;
  };

  /* Everything in view, clear of any panel over the canvas, no larger than 100%. `readable` keeps it at least 75% on a narrow screen. */
  const fit = useCallback(
    (positions: (id: string) => Pos, readable = false, own?: Record<string, Box>) => {
      const f = frame.current;
      const b = bounds(positions, own);
      if (!f || !b) return;
      const top = clearBelow(f, clearOf.current) + PAD / 2;
      const bottom = clearAbove(f, clearUnder?.current ?? null);
      /* What a panel over the right edge leaves, such as the peek. */
      const width = f.clientWidth - clearRight;
      const across = (width - PAD * 2) / b.width;
      const down = (f.clientHeight - top - (bottom ? bottom + PAD / 2 : PAD)) / b.height;
      const zoom = readable ? clamp(Math.max(Math.min(across, 1), 0.75)) : clamp(Math.min(across, down, 1));
      const x = b.width * zoom < width ? (width - b.width * zoom) / 2 : PAD / 4;
      setView({ zoom, x: x - b.minX * zoom, y: top - b.minY * zoom });
    },
    [bounds, clearOf, clearRight, clearUnder],
  );

  /* Measure every card once it's drawn, so `tidy` knows how tall each is. */
  useLayoutEffect(() => {
    const next: Record<string, Size> = {};
    for (const { id } of items) {
      const el = nodes.current.get(id);
      if (el) next[id] = { w: el.offsetWidth, h: el.offsetHeight };
    }
    // Measuring what was just drawn, then laying out by it, is what a layout effect is for.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSizes(next);
  }, [items]);

  /*
   * Where each row a line ends at is in its card, measured once it's drawn,
   * keyed by `rowKey`. Offsets are in the canvas's units, as the cards' sizes are.
   */
  const [rowBoxes, setRowBoxes] = useState<Record<string, { y: number; h: number }>>({});
  useLayoutEffect(() => {
    const next: Record<string, { y: number; h: number }> = {};
    for (const a of links.flatMap((l) => [l.from, ...l.to])) {
      const card = a.row ? nodes.current.get(a.item) : undefined;
      const row = card?.querySelector<HTMLElement>(`li[data-capability="${CSS.escape(a.row!)}"]`);
      if (!card || !row) continue;
      let y = 0;
      for (let el: HTMLElement | null = row; el && el !== card; el = el.offsetParent as HTMLElement | null) y += el.offsetTop;
      next[rowKey(a)] = { y, h: row.offsetHeight };
    }
    // Measuring what was just drawn, then drawing the lines by it, is what a layout effect is for.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRowBoxes(next);
  }, [links, sizes]);

  /* The first view, once the cards are measured: the saved one, or everything fitted. */
  const placed = useRef(false);
  const firstView = useEffectEvent(() => {
    if (!saved.view) fit(place, storageKey !== undefined);
  });
  useLayoutEffect(() => {
    if (!sizes || placed.current) return;
    placed.current = true;
    firstView();
  }, [sizes]);

  /*
   * Once the cards a new `fitKey` leaves are measured, fit them into view,
   * then show the card asked for while it was still off the map, if any.
   */
  const fittedFor = useRef(fitKey);
  const pending = useRef<{ ids: string[]; row?: string } | null>(null);
  const measured = useEffectEvent(() => {
    if (fittedFor.current !== fitKey) {
      fittedFor.current = fitKey;
      fit(place);
    }
    const p = pending.current;
    if (p && p.ids.some((id) => boxOf(id))) {
      pending.current = null;
      showNow(p.ids, p.row);
    }
  });
  useLayoutEffect(() => {
    if (!sizes || !placed.current) return;
    measured();
  }, [sizes]);

  /* Keep where the cards are and where the canvas is looking, a moment after they change. */
  useEffect(() => {
    if (!placed.current || !storageKey) return;
    const timer = setTimeout(() => writeSaved(storageKey, { positions: moved, groups: resized, view }), 250);
    return () => clearTimeout(timer);
  }, [storageKey, moved, resized, view]);

  const zoomAt = useCallback((px: number, py: number, to: (zoom: number) => number) => {
    setView((v) => {
      const zoom = clamp(to(v.zoom));
      const k = zoom / v.zoom;
      return { zoom, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
    });
  }, []);

  const zoomMiddle = useCallback(
    (to: (zoom: number) => number) => {
      const f = frame.current;
      if (f) zoomAt(f.clientWidth / 2, f.clientHeight / 2, to);
    },
    [zoomAt],
  );

  /* Move the camera to `to`, easing there unless the reader prefers less motion. */
  const glideTo = useCallback((to: View) => {
    cancelAnimationFrame(glide.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setView(to);
      return;
    }
    const from = viewNow.current;
    const start = performance.now();
    const step = (now: number) => {
      const k = Math.min((now - start) / GLIDE_MS, 1);
      const e = 1 - (1 - k) ** 3;
      setView({
        x: from.x + (to.x - from.x) * e,
        y: from.y + (to.y - from.y) * e,
        zoom: from.zoom + (to.zoom - from.zoom) * e,
      });
      if (k < 1) glide.current = requestAnimationFrame(step);
    };
    glide.current = requestAnimationFrame(step);
  }, []);

  /* Bring cards or groups into view, as `show` does, once they're measured. */
  function showNow(ids: string[], row?: string) {
    const f = frame.current;
    const drawn = ids.filter((id) => boxOf(id));
    if (!f || !drawn.length) return;
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const id of drawn) {
      const b = boxOf(id)!;
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w);
      maxY = Math.max(maxY, b.y + b.h);
    }
    const b = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
    const top = clearBelow(f, clearOf.current) + PAD / 2;
    const bottom = clearAbove(f, clearUnder?.current ?? null);
    const room = f.clientHeight - top - (bottom ? bottom + PAD / 2 : PAD);
    /*
     * One card: close enough to read. Several, or a group: far enough out to
     * take them all in, where they fit.
     */
    const width = Math.max(f.clientWidth - clearRight, f.clientWidth / 2);
    const fits = Math.min((width - PAD * 2) / b.w, room / b.h);
    const floor = drawn.length > 1 || !sizes?.[drawn[0]] ? Math.min(0.85, fits) : 0.85;
    const zoom = clamp(Math.min(Math.max(Math.min(viewNow.current.zoom, fits), floor), 1));
    const y = top + Math.max(0, (room - b.h * zoom) / 2) - b.y * zoom;
    glideTo({ zoom, x: width / 2 - (b.x + b.w / 2) * zoom, y });
    if (drawn.length === 1) setTop(drawn[0]);
    setFlash(drawn);
    const rows = row ? drawn.flatMap((id) => [...(nodes.current.get(id)?.querySelectorAll(row) ?? [])]) : [];
    for (const el of rows) el.setAttribute("data-flash", "");
    setTimeout(() => {
      setFlash((current) => (current === drawn ? [] : current));
      for (const el of rows) el.removeAttribute("data-flash");
    }, FLASH_MS);
  }

  useImperativeHandle(ref, () => ({
    show(ids, row) {
      /* Not on the map yet, such as when the page has just cleared a filter to show it: show it once it's drawn. */
      if (!ids.some((id) => boxOf(id))) pending.current = { ids, row };
      else showNow(ids, row);
    },
  }));

  const tidyUp = () => {
    setMoved({});
    setResized({});
    if (tidied) fit((id) => tidied[id] ?? { x: 0, y: 0 }, false, {});
  };

  /* Wheel events have to be non-passive to keep the page itself from scrolling or zooming. */
  useEffect(() => {
    const f = frame.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const scale = e.deltaMode === 1 ? 33 : 1;
      if (e.ctrlKey || e.metaKey) {
        const r = f.getBoundingClientRect();
        zoomAt(e.clientX - r.left, e.clientY - r.top, (z) => z * Math.exp(-e.deltaY * scale * 0.0025));
      } else {
        const dx = (e.shiftKey ? e.deltaY : e.deltaX) * scale;
        const dy = (e.shiftKey ? 0 : e.deltaY) * scale;
        setView((v) => ({ ...v, x: v.x - dx, y: v.y - dy }));
      }
    };
    f.addEventListener("wheel", onWheel, { passive: false });
    return () => f.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const fitAll = () => fit(place);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "+" || e.key === "=") zoomMiddle((z) => z * 1.2);
      else if (e.key === "-") zoomMiddle((z) => z / 1.2);
      else if (e.key === "0") fitAll();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /* Which card or row the pointer is over, as `onHover` was last told, so it's told only of a change. */
  const hovered = useRef("");
  const hoverTo = (at: Anchor | null) => {
    const key = at ? rowKey(at) : "";
    if (key === hovered.current) return;
    hovered.current = key;
    onHover?.(at);
  };
  /*
   * While a card or group is dragged, it stays what's hovered, as the press
   * set it, so its lines follow it; and while the canvas pans, what was. Not
   * over a popover a card opened, which React bubbles here though it's
   * drawn elsewhere.
   */
  const held = () => !!gesture.current && (gesture.current.kind !== "pan" || gesture.current.moved);
  const hover = (e: ReactPointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (!onHover || held() || !e.currentTarget.contains(target)) return;
    const item = target.closest<HTMLElement>(".item, .group")?.dataset.id;
    const row = target.closest<HTMLElement>("li[data-capability]")?.dataset.capability;
    hoverTo(item ? { item, row } : null);
  };

  /*
   * Every press on the canvas: on a resize handle it resizes that group, on a
   * grip it moves that card or group, and anywhere else it pans once it moves,
   * so a click on a card or group still reaches it. Buttons, such as a
   * maturity ring, take their own presses, as does anything in a popover,
   * which React bubbles here though it's drawn elsewhere.
   */
  const press = (e: ReactPointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (e.button !== 0 || !e.currentTarget.contains(target) || target.closest("[data-no-pan]")) return;
    cancelAnimationFrame(glide.current);
    const at = { sx: e.clientX, sy: e.clientY, moved: false };
    const group = target.closest<HTMLElement>(".group")?.dataset.id;
    const card = target.closest<HTMLElement>(".item")?.dataset.id;
    const edge = target.closest<HTMLElement>("[data-resize]")?.dataset.resize;
    if (edge && !EDGES[edge]) return;
    const grip = target.closest(".grip");
    const box = group ? boxOf(group) : null;
    if (group && edge && box) gesture.current = { ...at, kind: "resize", id: group, edge, box };
    else if (card && grip) gesture.current = { ...at, kind: "card", id: card, from: place(card) };
    else if (group && grip) {
      const members = groups.find((g) => g.id === group)?.items.filter((id) => sizes?.[id]) ?? [];
      gesture.current = { ...at, kind: "group", id: group, from: Object.fromEntries(members.map((id) => [id, place(id)])), box: resized[group] };
    } else gesture.current = { ...at, kind: "pan", from: view };
    /* Dragging something holds the press at once, so it follows the pointer even past the canvas's edge. A pan waits until it moves. */
    if (gesture.current.kind !== "pan") e.currentTarget.setPointerCapture(e.pointerId);
    /* What's picked up is what's hovered while it's dragged, so its lines show and follow it. */
    if (gesture.current.kind === "card" || gesture.current.kind === "group") hoverTo({ item: gesture.current.id });
  };

  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g) return;
    if (!g.moved) {
      if (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < DRAG_FROM) return;
      g.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      setActive({ kind: g.kind, id: "id" in g ? g.id : undefined, edge: g.kind === "resize" ? g.edge : undefined });
      if (g.kind === "card") setTop(g.id);
      if (g.kind === "group" || g.kind === "resize") setTopGroup(g.id);
    }
    if (g.kind === "pan") {
      setView((v) => ({ ...v, x: g.from.x + e.clientX - g.sx, y: g.from.y + e.clientY - g.sy }));
      return;
    }
    const dx = (e.clientX - g.sx) / view.zoom;
    const dy = (e.clientY - g.sy) / view.zoom;
    const by = (p: Pos) => ({ x: Math.round(p.x + dx), y: Math.round(p.y + dy) });
    if (g.kind === "card") setMoved((m) => ({ ...m, [g.id]: by(g.from) }));
    else if (g.kind === "group") {
      setMoved((m) => ({ ...m, ...Object.fromEntries(Object.entries(g.from).map(([id, p]) => [id, by(p)])) }));
      const box = g.box;
      if (box) setResized((r) => ({ ...r, [g.id]: { ...box, ...by(box) } }));
    } else {
      /* Each edge being dragged moves by as far as the pointer has, and the opposite one stays put. */
      const [ex, ey] = EDGES[g.edge];
      let { x, y, w, h } = g.box;
      if (ex) {
        const to = Math.max(MIN_GROUP, Math.round(w + ex * dx));
        if (ex < 0) x += w - to;
        w = to;
      }
      if (ey) {
        const to = Math.max(MIN_GROUP, Math.round(h + ey * dy));
        if (ey < 0) y += h - to;
        h = to;
      }
      setResized((r) => ({ ...r, [g.id]: { x, y, w, h } }));
    }
  };

  const release = () => {
    if (gesture.current?.moved) {
      dragged.current = true;
      setTimeout(() => (dragged.current = false));
    }
    gesture.current = null;
    setActive(null);
  };

  const cursor = !active ? undefined : active.kind === "resize" ? RESIZE_CURSORS[active.edge!] : "grabbing";

  /* A line's end: its card's box, or its row's across its card, or null if it isn't drawn. */
  const anchorBox = (a: Anchor): (Box & { row: boolean }) | null => {
    const b = boxOf(a.item);
    if (!b) return null;
    if (!a.row) return { ...b, row: false };
    const r = rowBoxes[rowKey(a)];
    return r ? { x: b.x, y: b.y + r.y, w: b.w, h: r.h, row: true } : null;
  };
  /* Each line, curving between its ends. */
  const linkPaths = tidied
    ? links.flatMap((l, n) => {
        const from = anchorBox(l.from);
        if (!from) return [];
        return l.to.flatMap((a) => {
          const to = anchorBox(a);
          return to ? [{ id: `${n}|${l.tone}|${rowKey(a)}`, tone: l.tone, label: l.label, ...curve(from, to) }] : [];
        });
      })
    : [];

  /* The cards of the group moved last, which sit over the other groups with it. */
  const inTopGroup = new Set(groups.find((g) => g.id === topGroup)?.items ?? []);
  /* The group moved last and the groups inside it, which stay over it. */
  const lifted = new Set<string>();
  const lift = (id: string) => {
    lifted.add(id);
    for (const part of groups.find((g) => g.id === id)?.parts ?? []) lift(part);
  };
  if (topGroup) lift(topGroup);

  return (
    <Box
      ref={frame}
      sx={[frameSx, active ? draggingSx : null, ...(Array.isArray(sx) ? sx : [sx])]}
      style={{
        backgroundSize: `${DOT * view.zoom}px ${DOT * view.zoom}px`,
        backgroundPosition: `${view.x}px ${view.y}px`,
        cursor,
      }}
      onPointerDown={press}
      onPointerOver={hover}
      onPointerLeave={() => {
        if (!held()) hoverTo(null);
      }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onClickCapture={(e) => {
        if (dragged.current) e.stopPropagation();
      }}
    >
      {/*
        Moved by whole pixels, and zoomed with CSS zoom rather than a scale
        transform: the cards are laid out at the size they're shown, so their
        text is drawn as crisply as the rest of the page's, not shrunk from
        another size. Inside, everything is in canvas units, placed by left
        and top, which the zoom scales. No will-change: with it, the browser
        scales one bitmap of the cards on zoom, and their text blurs.
      */}
      <Box sx={cornerSx} style={{ transform: `translate(${Math.round(view.x)}px, ${Math.round(view.y)}px)` }}>
        {/* --zoom lets what keeps its size on screen, such as a resize handle, undo the zoom. */}
        <Box sx={cornerSx} style={{ zoom: view.zoom, "--zoom": view.zoom } as CSSProperties}>
          {tidied
            ? groups.map((group) => {
                const b = groupBox(group, place);
                return b ? (
                  /* `group` is how a press finds the group it's on, and how the page lights one. */
                  <Box
                    key={group.id}
                    data-id={group.id}
                    className="group"
                    sx={[groupSx, group.onOpen ? openableSx : null, active?.id === group.id ? liftedGroupSx : null, flash.includes(group.id) ? flashSx : null]}
                    style={{
                      left: b.x,
                      top: b.y,
                      width: b.w,
                      height: b.h,
                      zIndex: lifted.has(group.id) ? 2 : 0,
                    }}
                    onClick={(e) => {
                      const target = e.target as HTMLElement;
                      if (!e.currentTarget.contains(target) || target.closest(".grip, [data-resize], [data-no-pan]")) return;
                      group.onOpen?.();
                    }}
                  >
                    <Box sx={groupLabelSx}>
                      <Grip />
                      {group.label}
                    </Box>
                    {Object.keys(EDGES).map((edge) => (
                      <Box key={edge} data-resize={edge} sx={[resizeSx, RESIZE_SX[edge]]} />
                    ))}
                  </Box>
                ) : null;
              })
            : null}
          {linkPaths.length ? (
            <Box component="svg" aria-hidden sx={linksSx}>
              {linkPaths.map((l) => (
                <g key={l.id} className={l.tone}>
                  <path d={l.d} />
                  <circle cx={l.x2} cy={l.y2} r={4} />
                </g>
              ))}
            </Box>
          ) : null}
          {linkPaths.map((l) =>
            l.label ? (
              <Box key={l.id} component="span" sx={linkLabelSx} style={{ left: l.mx, top: l.my }}>
                {l.label}
              </Box>
            ) : null,
          )}
          {items.map(({ id, node }) => {
            const p = place(id);
            const lifted = active?.kind === "card" && active.id === id;
            return (
              /* `item` is how a press finds the card it's on. */
              <Box
                key={id}
                ref={(el: HTMLDivElement | null) => {
                  if (el) nodes.current.set(id, el);
                  else nodes.current.delete(id);
                }}
                data-id={id}
                className="item"
                sx={[itemSx, lifted ? { boxShadow: 8 } : null, flash.includes(id) ? flashSx : null]}
                style={{
                  left: p.x,
                  top: p.y,
                  visibility: tidied ? undefined : "hidden",
                  zIndex: lifted ? 5 : top === id ? 4 : topGroup && inTopGroup.has(id) ? 3 : 1,
                }}
              >
                {node}
              </Box>
            );
          })}
        </Box>
      </Box>

      <Box sx={[panelSx, zoomSx]} data-no-pan>
        <Box component="button" type="button" sx={zoomButtonSx} onClick={() => zoomMiddle((z) => z / 1.2)} aria-label="Zoom out">
          −
        </Box>
        <Tooltip title="Back to 100%">
          <Box
            component="button"
            type="button"
            sx={[zoomButtonSx, { minWidth: 52, fontVariantNumeric: "tabular-nums", color: "text.secondary" }]}
            onClick={() => zoomMiddle(() => 1)}
          >
            {Math.round(view.zoom * 100)}%
          </Box>
        </Tooltip>
        <Box component="button" type="button" sx={zoomButtonSx} onClick={() => zoomMiddle((z) => z * 1.2)} aria-label="Zoom in">
          +
        </Box>
        <Box component="span" aria-hidden sx={{ width: "1px", height: 18, mx: 0.5, bgcolor: "surface.borderStrong" }} />
        <Box component="button" type="button" sx={[zoomButtonSx, { fontWeight: 600 }]} onClick={fitAll}>
          Fit
        </Box>
        <Tooltip title="Put every card back in its tidy place">
          <Box component="button" type="button" sx={[zoomButtonSx, { fontWeight: 600 }]} onClick={tidyUp}>
            Tidy
          </Box>
        </Tooltip>
      </Box>
    </Box>
  );
}

/*
 * A panel floating over the canvas, such as the zoom controls or the page's
 * bars: frosted, so the canvas shows through it faintly.
 */
export const panelSx: SystemStyleObject<Theme> = {
  bgcolor: "surface.panel",
  border: 1,
  borderColor: "divider",
  borderRadius: "8px",
  boxShadow: (t) => t.vars.palette.surface.shadow,
  backdropFilter: "blur(14px) saturate(1.4)",
  WebkitBackdropFilter: "blur(14px) saturate(1.4)",
  cursor: "default",
};

/* The canvas fills the view it's in, its dots drawn at its zoom and offset. */
const frameSx: SystemStyleObject<Theme> = {
  position: "absolute",
  inset: 0,
  overflow: "hidden",
  cursor: "grab",
  touchAction: "none",
  userSelect: "none",
  bgcolor: "background.default",
  backgroundImage: (t) => `radial-gradient(${t.vars.palette.surface.dot} 1.1px, transparent 1.3px)`,
  "& .item .grip:hover, & .group .grip:hover": { color: "text.primary" },
  /* A row just brought into view, lit up for a moment. */
  "& [data-flash]": { animation: (t) => `${flashRow(t)} 1.8s ease-out` },
};

/* While something is dragged, the cursor Canvas sets holds over everything it passes. */
const draggingSx: SystemStyleObject<Theme> = { "& *": { cursor: "inherit !important" } };

/* The world, moved by the view's offset, and inside it the world at its zoom: both from the canvas's top left. */
const cornerSx: SystemStyleObject<Theme> = { position: "absolute", top: 0, left: 0 };

/* A card, or a group, just brought into view, lit up for a moment; and a row in one. */
const flashRing = (t: Theme) => keyframes`
  0%, 35% {
    box-shadow: 0 0 0 3px ${t.vars.palette.primary.main}, 0 0 32px 4px color-mix(in srgb, ${t.vars.palette.primary.main} 35%, transparent);
  }
  100% {
    box-shadow: 0 0 0 3px transparent, 0 0 32px 4px transparent;
  }
`;
const flashRow = (t: Theme) => keyframes`
  0%, 35% {
    background-color: color-mix(in srgb, ${t.vars.palette.primary.main} 22%, transparent);
  }
  100% {
    background-color: transparent;
  }
`;
const flashSx: SystemStyleObject<Theme> = { animation: (t) => `${flashRing(t)} 1.8s ease-out` };

/* Each card sits at its own place on the canvas, set by Canvas. Its grip drags it, and a click opens it. */
const itemSx: SystemStyleObject<Theme> = {
  position: "absolute",
  top: 0,
  left: 0,
  cursor: "pointer",
  borderRadius: "8px",
  transition: "box-shadow 120ms",
};

/*
 * An area: a wash behind its cards, sized by Canvas to wrap them or larger,
 * with its grip, name and maturity in the room above them. Its grip moves it
 * with its cards, its edges resize it, a click opens it, and dragging
 * anywhere else on it moves the canvas, as the background does. Its grip
 * waits in the margin left of its name, showing only while the area is
 * hovered or dragged.
 */
const groupSx: SystemStyleObject<Theme> = {
  position: "absolute",
  top: 0,
  left: 0,
  borderRadius: "14px",
  bgcolor: "area.bg",
  border: 1,
  borderColor: "area.border",
  transition: "border-color 120ms, box-shadow 120ms",
  "&:hover > :first-of-type > .grip": { opacity: 1 },
  "&:hover > [data-resize=se]::after": { opacity: 0.7 },
  "& > [data-resize=se]:hover::after": { opacity: 1 },
};
const openableSx: SystemStyleObject<Theme> = {
  cursor: "pointer",
  "&:hover": { borderColor: "primary.main", boxShadow: (t) => t.vars.palette.lit.ring },
};
const liftedGroupSx: SystemStyleObject<Theme> = { boxShadow: 8, "& > :first-of-type > .grip": { opacity: 1 } };

/* One line in the room above the cards, lined up with them. */
const groupLabelSx: SystemStyleObject<Theme> = {
  position: "absolute",
  top: 10,
  left: 18,
  right: 14,
  height: 24,
  display: "flex",
  alignItems: "center",
  gap: 1,
  "& > .grip": {
    position: "absolute",
    left: "-21px",
    p: "3px",
    borderRadius: "4px",
    color: "text.disabled",
    opacity: 0,
    transition: "opacity 120ms, color 120ms",
  },
};

/*
 * The edges and corners an area is resized by, straddling its border. They
 * keep the same size on screen at any zoom, undoing the canvas's (--zoom, set
 * by Canvas), so they're as easy to catch zoomed out as in. The bottom right
 * corner, the one most reached for, is the largest and shows a mark on hover.
 */
const resizeSx: SystemStyleObject<Theme> = { position: "absolute", zoom: "calc(1 / var(--zoom, 1))" };
const along = { left: 16, right: 16, height: 12, cursor: "ns-resize" };
const upright = { top: 16, bottom: 16, width: 12, cursor: "ew-resize" };
const corner = { width: 18, height: 18 };
const RESIZE_SX: Record<string, SystemStyleObject<Theme>> = {
  n: { ...along, top: -6 },
  s: { ...along, bottom: -6 },
  e: { ...upright, right: -6 },
  w: { ...upright, left: -6 },
  ne: { ...corner, top: -7, right: -7, cursor: "nesw-resize" },
  sw: { ...corner, bottom: -7, left: -7, cursor: "nesw-resize" },
  nw: { ...corner, top: -7, left: -7, cursor: "nwse-resize" },
  se: {
    bottom: -8,
    right: -8,
    width: 26,
    height: 26,
    cursor: "nwse-resize",
    "&::after": {
      content: '""',
      position: "absolute",
      right: 10,
      bottom: 10,
      width: 10,
      height: 10,
      borderRight: "2.5px solid",
      borderBottom: "2.5px solid",
      borderColor: "primary.main",
      borderBottomRightRadius: "5px",
      opacity: 0,
      transition: "opacity 120ms",
    },
  },
};

/* Lines from one card to others, under the cards: solid from what's selected, dashed from what's hovered. */
const linksSx: SystemStyleObject<Theme> = {
  position: "absolute",
  top: 0,
  left: 0,
  width: "1px",
  height: "1px",
  overflow: "visible",
  pointerEvents: "none",
  "& path": { fill: "none", stroke: (t) => t.vars.palette.primary.main, strokeWidth: 2, opacity: 0.75 },
  "& .hover path": { strokeDasharray: "6 5", opacity: 0.6 },
  "& circle": { fill: (t) => t.vars.palette.primary.main },
};

/* A line's label, halfway along it, over the line and under the cards. */
const linkLabelSx: SystemStyleObject<Theme> = {
  position: "absolute",
  transform: "translate(-50%, -50%)",
  px: 1,
  py: "2px",
  fontSize: 12,
  fontWeight: 600,
  lineHeight: 1.4,
  whiteSpace: "nowrap",
  color: "primary.main",
  bgcolor: "background.default",
  border: 1,
  borderColor: (t) => `color-mix(in srgb, ${t.vars.palette.primary.main} 45%, transparent)`,
  borderRadius: 999,
  pointerEvents: "none",
};

/* No lines: one array, so the canvas doesn't measure rows again on every render. */
const NO_LINKS: CanvasLink[] = [];

/* An anchor as a key: its card, and its row, if any. */
const rowKey = (a: Anchor) => `${a.item}\n${a.row ?? ""}`;

/* The point halfway along a cubic curve, from its ends and control points. */
const halfway = (a: number, b: number, c: number, d: number) => (a + 3 * b + 3 * c + d) / 8;

/*
 * A line between two boxes, as an SVG path, where it ends, and the point
 * halfway along it, `mx` and `my`. One in a lane
 * above or below the other is joined bottom to top. Side by side, or from or
 * to a row, which has a card's edges only at its sides, they're joined side
 * to side, the sides facing each other, or both right sides when one is
 * above the other.
 */
function curve(f: Box & { row: boolean }, t: Box & { row: boolean }): { d: string; x2: number; y2: number; mx: number; my: number } {
  const overlapY = t.y < f.y + f.h && t.y + t.h > f.y;
  if (!f.row && !t.row && !overlapY) {
    const down = t.y >= f.y + f.h;
    const x1 = f.x + f.w / 2;
    const y1 = down ? f.y + f.h : f.y;
    const x2 = t.x + t.w / 2;
    const y2 = down ? t.y : t.y + t.h;
    const bend = Math.max(48, Math.abs(y2 - y1) / 2) * (down ? 1 : -1);
    return {
      d: `M${x1},${y1} C${x1},${y1 + bend} ${x2},${y2 - bend} ${x2},${y2}`,
      x2,
      y2,
      mx: halfway(x1, x1, x2, x2),
      my: halfway(y1, y1 + bend, y2 - bend, y2),
    };
  }
  const y1 = f.y + f.h / 2;
  const y2 = t.y + t.h / 2;
  const overlapX = t.x < f.x + f.w && t.x + t.w > f.x;
  if (overlapX) {
    const x1 = f.x + f.w;
    const x2 = t.x + t.w;
    const bend = Math.max(48, Math.abs(y2 - y1) / 4);
    const cx = Math.max(x1, x2) + bend;
    return { d: `M${x1},${y1} C${cx},${y1} ${cx},${y2} ${x2},${y2}`, x2, y2, mx: halfway(x1, cx, cx, x2), my: halfway(y1, y1, y2, y2) };
  }
  const right = t.x > f.x;
  const x1 = right ? f.x + f.w : f.x;
  const x2 = right ? t.x : t.x + t.w;
  const bend = Math.max(48, Math.abs(x2 - x1) / 2) * (right ? 1 : -1);
  return {
    d: `M${x1},${y1} C${x1 + bend},${y1} ${x2 - bend},${y2} ${x2},${y2}`,
    x2,
    y2,
    mx: halfway(x1, x1 + bend, x2 - bend, x2),
    my: halfway(y1, y1, y2, y2),
  };
}

/* The zoom controls, at the canvas's bottom right. */
const zoomSx: SystemStyleObject<Theme> = {
  position: "absolute",
  right: 16,
  bottom: 16,
  display: "flex",
  alignItems: "center",
  p: 0.5,
  gap: "2px",
};

const zoomButtonSx: SystemStyleObject<Theme> = {
  font: "inherit",
  fontSize: 13,
  color: "text.primary",
  bgcolor: "transparent",
  border: 0,
  borderRadius: "5px",
  height: 30,
  minWidth: 30,
  px: 1,
  cursor: "pointer",
  "&:hover": { bgcolor: "surface.accentSoft", color: "primary.main" },
};

/* The saved layout. Storage can be unavailable or hold anything, so a failure just means none. */
function readSaved(key: string): Saved {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? (JSON.parse(raw) as Saved) : null;
    if (parsed && typeof parsed.positions === "object" && parsed.positions) {
      const v = parsed.view;
      const valid = v && [v.x, v.y, v.zoom].every((n) => typeof n === "number" && Number.isFinite(n));
      const groups = parsed.groups && typeof parsed.groups === "object" ? parsed.groups : undefined;
      return { positions: parsed.positions, groups, view: valid ? { ...v, zoom: clamp(v.zoom) } : undefined };
    }
  } catch {
    /* No storage, or something unreadable in it: start tidy. */
  }
  return { positions: {} };
}

function writeSaved(key: string, saved: Saved) {
  try {
    localStorage.setItem(key, JSON.stringify(saved));
  } catch {
    /* No storage: the layout just won't survive a reload. */
  }
}
