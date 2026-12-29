// docqet:implements capability:peek-at-a-related-doc
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import Box from "@mui/material/Box";
import Portal from "@mui/material/Portal";
import Tooltip from "@mui/material/Tooltip";
import useMediaQuery from "@mui/material/useMediaQuery";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CropSquareRoundedIcon from "@mui/icons-material/CropSquareRounded";
import FilterNoneRoundedIcon from "@mui/icons-material/FilterNoneRounded";
import RemoveRoundedIcon from "@mui/icons-material/RemoveRounded";
import { OpenPage, PeekBody, PeekHead, headButtonSx, nameOf as docName } from "./PeekBody";
import { PEEK_KINDS, summarize } from "./summary";
import { KindIcon as DocIcon } from "../indexParts";
import { useFeedback } from "../feedback/data";
import { FEEDBACK_KINDS, FeedbackIcon, FeedbackPeekBody, FeedbackPeekHead, feedbackName } from "../feedback/FeedbackPeek";
import { useUpdates } from "../updates/data";
import { UPDATE_KINDS, UpdateIcon, UpdatePeekBody, UpdatePeekHead, updateName } from "../updates/UpdatePeek";
import {
  docHref,
  frontPanel,
  isBuiltIn,
  isDoc,
  isFeedback,
  isUpdate,
  minimizePanel,
  openPeek,
  panelsOf,
  param,
  peeksOn,
  samePeek,
  setPanels,
  usePanels,
  type PanelAt,
  type PeekAt,
  type PeekPanel,
  type Route,
} from "../../routes";
import { find, type DocqetState } from "../../state";

/* Names what a peek is of, whether a doc, feedback or an update. */
function useNameOf(state: DocqetState): (at: PanelAt) => string {
  const feedback = useFeedback();
  const updates = useUpdates();
  return (at) => (isFeedback(at) ? feedbackName(feedback, at) : isUpdate(at) ? updateName(updates, at) : docName(state, at));
}
const KindIcon = ({ kind, size }: { kind: PanelAt["kind"]; size: number }) =>
  kind === "feedback" || kind === "feedback-group" ? (
    <FeedbackIcon kind={kind} size={size} />
  ) : kind === "update" || kind === "release" ? (
    <UpdateIcon kind={kind} size={size} />
  ) : (
    <DocIcon kind={kind} size={size} />
  );

/*
 * Where each peek is in the window and how big, by its ID, kept while the app
 * is open, so a peek stays put while others open and close.
 */
type Spot = { left: number; top: number; width: number; height: number | null };
const spots = new Map<string, Spot>();

const WIDTH = 360;
const MIN_WIDTH = 300;
const MIN_HEIGHT = 180;
/* How much of a peek stays in the window however far it's dragged: its header, at least. */
const KEEP = 48;
/* How far a peek opened after another steps down and left from it, so it's plain a new one opened. */
const CASCADE = 36;
/* The window's edge it keeps off. */
const EDGE = 12;
/* Over the bar and the side nav, under the scope's panel, dialogs, popovers and tooltips. */
const Z_BASE = 1150;

/*
 * How peeks move as they open, close, minimize and maximize, so each change
 * reads as the same window going somewhere rather than one vanishing and
 * another appearing: quick, easing out as they arrive and in as they leave,
 * and none at all for whoever asks for less motion.
 */
const EASE_OUT = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const EASE_IN = "cubic-bezier(0.4, 0, 1, 1)";
const OPEN_MS = 220;
const CLOSE_MS = 150;
const MINIMIZE_MS = 240;
const RESIZE_MS = 220;
const lessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Each open peek's element, and whether it's a phone's sheet, so closing and minimizing can move it before it goes. */
const elements = new Map<string, { el: HTMLElement; sheet: boolean }>();
/* Where the reader last pressed, so a peek grows out of the link that opened it. */
const pressed: { x: number; y: number; at: number } = { x: 0, y: 0, at: 0 };
/* A peek's place just before it's maximized or restored, so it can glide from there. */
const before = new Map<string, DOMRect>();
/* Peeks on their way out, so a second close doesn't start again. */
const leaving = new Set<string>();

/* Plays a peek's way out, `keyframes` from where it is, then resolves; at once with less motion or when it isn't showing. */
function playOut(id: string, keyframes: (r: DOMRect, sheet: boolean) => Keyframe[], ms: number): Promise<void> {
  const found = elements.get(id);
  if (!found || lessMotion()) return Promise.resolve();
  found.el.style.pointerEvents = "none";
  const a = found.el.animate(keyframes(found.el.getBoundingClientRect(), found.sheet), { duration: ms, easing: EASE_IN, fill: "forwards" });
  return a.finished.then(
    () => undefined,
    () => undefined,
  );
}

/* Closes a peek, fading and settling it away first, or sliding a phone's sheet down. */
export function closePanel(id: string) {
  if (leaving.has(id)) return;
  leaving.add(id);
  playOut(
    id,
    (_r, sheet) =>
      sheet
        ? [{ transform: "none" }, { transform: "translateY(100%)" }]
        : [
            { opacity: 1, transform: "none" },
            { opacity: 0, transform: "translateY(6px) scale(0.96)" },
          ],
    CLOSE_MS,
  ).then(() => {
    leaving.delete(id);
    setPanels(panelsOf(window.location.search).filter((p) => p.id !== id));
  });
}

/* Minimizes a peek, shrinking it down into the tray at the bottom right first. */
function shrinkToTray(id: string) {
  if (leaving.has(id)) return;
  leaving.add(id);
  playOut(
    id,
    (r) => {
      const dx = window.innerWidth - EDGE - 100 - (r.left + r.width / 2);
      const dy = window.innerHeight - EDGE - 18 - (r.top + r.height / 2);
      return [
        { opacity: 1, transform: "none" },
        { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(0.2)` },
      ];
    },
    MINIMIZE_MS,
  ).then(() => {
    leaving.delete(id);
    minimizePanel(id);
  });
}

/* Maximizes or restores a peek, keeping where it is now so it glides to where it goes. */
function toggleMax(id: string, maximized: boolean) {
  const found = elements.get(id);
  if (found) before.set(id, found.el.getBoundingClientRect());
  frontPanel(id, maximized ? null : "max");
}

/* A spot kept inside the window: its header at least showing, and no wider or taller than there's room for. */
function clamp(spot: Spot): Spot {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(Math.max(MIN_WIDTH, spot.width), vw - 2 * EDGE);
  const left = Math.min(Math.max(0, spot.left), Math.max(0, vw - width));
  const top = Math.min(Math.max(0, spot.top), Math.max(0, vh - KEEP));
  const height = spot.height === null ? null : Math.min(Math.max(MIN_HEIGHT, spot.height), vh - top);
  return { left, top, width, height };
}

/* Where the first peek opens: at the top right, under the bar. */
const startSpot = (): Spot => ({ left: window.innerWidth - WIDTH - EDGE, top: 68, width: WIDTH, height: null });

/*
 * Where a new peek opens, never right over another. Opened from a peek,
 * `from`, beside it on the left, where there's room, so the two read as a
 * path; otherwise, and when opened from the page, a step down and left of
 * `after`, the one in front, starting again from the top right once the
 * steps run out of room.
 */
function firstSpot(from: Spot | undefined, after: Spot | undefined): Spot {
  if (from) {
    const left = from.left - WIDTH - EDGE;
    if (left >= 0) return clamp({ left, top: from.top, width: WIDTH, height: null });
  }
  /* As tall as what it shows, whatever size the one it steps from was made. */
  const base = (from ?? after) ? { ...(from ?? after)!, width: WIDTH, height: null } : undefined;
  if (!base) return clamp(startSpot());
  const stepped = { ...base, left: base.left - CASCADE, top: base.top + CASCADE };
  return clamp(stepped.left < 0 || stepped.top > window.innerHeight / 2 ? { ...startSpot(), top: 68 + CASCADE / 2 } : stepped);
}

/*
 * The peeks over a doc's page: whatever docs links on the page name, each
 * opened in a panel floating over the whole window, the bar and side nav
 * included, rather than leaving the page, so it stays as the reader left
 * it, its tab, scroll and filters, and leaving it is a choice, through Open
 * page or a link opened in a new tab. Several can be open, a few at most
 * (see `go`): a link on the page opens another, and a link in a peek opens
 * another beside it, which shows the path it was reached by, from the page
 * through each peek, and how it relates to the one it was opened from. Each
 * new one opens clear of the others, so it's plain it's new. They're in the
 * address (see `setPanels`), so back closes them, and a reload or a link
 * keeps them.
 *
 * Nothing behind them is covered over or blocked. Each is a window: a
 * title bar with its kind and where it sits, and minimize, maximize and
 * close, dragged by the bar, which a double-click
 * maximizes or restores, and sized from its corner. Minimized, it's a tab
 * in a tray along the bottom, which restores it. Clicking one brings it to
 * the front. Each opens growing out of the link that opened it, closes
 * settling away, shrinks into the tray and glides to and from filling the
 * window, so nothing jumps. How what it shows relates to the page heads each. Esc closes
 * the one in front, handing focus back to what opened it. On a phone only
 * the one in front shows, as a sheet across the bottom, as the map's peek
 * is, with no minimizing or maximizing.
 */
export default function FloatingPeeks({ state, route }: { state: DocqetState; route: Route }) {
  const phone = useMediaQuery((t: Theme) => t.breakpoints.down("sm"));
  const all = usePanels();
  const panels = peeksOn(route) ? all : [];

  /* Where the reader presses, for the next peek to grow out of. */
  useEffect(() => {
    const onDown = (e: globalThis.PointerEvent) => Object.assign(pressed, { x: e.clientX, y: e.clientY, at: Date.now() });
    window.addEventListener("pointerdown", onDown, true);
    return () => window.removeEventListener("pointerdown", onDown, true);
  }, []);

  /* Esc closes the one in front, unless it's closing a popover, a dialog or a drawer, or clearing a search. */
  useEffect(() => {
    if (!panels.length) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || (e.target as HTMLElement).closest?.(".search, .MuiPopover-root, .MuiDialog-root, .MuiDrawer-root"))
        return;
      if (e.target instanceof HTMLInputElement && e.target.value) return;
      const now = panelsOf(window.location.search);
      const front = now.findLast((p) => p.size !== "min");
      if (front) closePanel(front.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panels.length]);

  if (!peeksOn(route) || !panels.length) return null;
  /* What a peek relates to: the doc whose page it's over, or, over the rubric, the capability chosen there, if any, which it names. */
  const chosen = route.kind === "doc" ? null : find(state.capabilities, param("capability") ?? "");
  const here: PeekAt | null = route.kind === "doc" ? { kind: route.doc, id: route.id } : chosen ? { kind: "capability", id: chosen.id } : null;
  const open = panels.filter((p) => p.size !== "min");
  const minimized = panels.filter((p) => p.size === "min");
  const front = phone ? panels.at(-1) : open.at(-1);
  /* Drawn in a steady order, so bringing one forward never moves it in the page, which would drop its focus and a drag; the order they're in is their stacking. */
  const drawn = phone ? (front ? [front] : []) : [...open].sort((a, b) => a.id.localeCompare(b.id));
  return (
    <Portal>
      {drawn.map((p) => {
        /* Where it opens from, for one that hasn't opened yet: the peek it was opened from, if that's open, and the one in front of it. */
        const from = open.find((o) => o !== p && samePeek(o.path.at(-1), p.path.at(-2)));
        const after = open.filter((o) => o !== p && spots.has(o.id)).at(-1);
        return (
          <Panel
            key={p.id}
            state={state}
            here={here}
            page={route.kind === "doc"}
            panel={p}
            z={Z_BASE + panels.indexOf(p)}
            front={p === front}
            phone={phone}
            opensFrom={from ? spots.get(from.id) : undefined}
            opensAfter={after ? spots.get(after.id) : undefined}
          />
        );
      })}
      {!phone && minimized.length ? <Tray state={state} panels={minimized} /> : null}
    </Portal>
  );
}

/* The minimized peeks, each a tab along the bottom of the window, which restores it, with its own close. */
function Tray({ state, panels }: { state: DocqetState; panels: PeekPanel[] }) {
  const nameOf = useNameOf(state);
  const close = (id: string) => setPanels(panelsOf(window.location.search).filter((p) => p.id !== id));
  return (
    <Box component="nav" aria-label="Minimized peeks" sx={traySx}>
      {panels.map((p) => {
        const at = p.path.at(-1)!;
        const name = nameOf(at);
        return (
          <Box key={p.id} sx={tabSx}>
            <Tooltip title={`Restore ${name}`}>
              <Box component="button" type="button" sx={tabRestoreSx} onClick={() => frontPanel(p.id, null)}>
                <KindIcon kind={at.kind} size={15} />
                <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {name}
                </Box>
              </Box>
            </Tooltip>
            <Tooltip title="Close">
              <Box component="button" type="button" sx={[headButtonSx, { width: 24, height: 24 }]} onClick={() => close(p.id)} aria-label={`Close ${name}`}>
                <CloseRoundedIcon sx={{ fontSize: 16 }} />
              </Box>
            </Tooltip>
          </Box>
        );
      })}
    </Box>
  );
}

function Panel({
  state,
  here,
  page,
  panel,
  z,
  front,
  phone,
  opensFrom,
  opensAfter,
}: {
  state: DocqetState;
  /* What it relates to when it was opened from no other peek, if anything, and whether that's the page it's over, which it calls "this". */
  here: PeekAt | null;
  page: boolean;
  panel: PeekPanel;
  z: number;
  front: boolean;
  phone: boolean;
  opensFrom?: Spot;
  opensAfter?: Spot;
}) {
  const el = useRef<HTMLElement>(null);
  const [spot, setSpot] = useState<Spot>(() => spots.get(panel.id) ?? firstSpot(opensFrom, opensAfter));
  const pointer = useRef<{ mode: "move" | "size"; x: number; y: number; from: Spot } | null>(null);
  const { path } = panel;
  const maximized = !phone && panel.size === "max";
  const at = path.at(-1)!;
  /* What it relates to: the peek it was opened from, or else the page. */
  const openedFrom = path.length > 1 ? path.at(-2)! : here;
  const parent = openedFrom && isDoc(openedFrom) ? openedFrom : null;
  const nameOf = useNameOf(state);
  const s = !isDoc(at) ? null : summarize(state, at);

  const remember = (next: Spot) => {
    spots.set(panel.id, next);
    setSpot(next);
  };
  useEffect(() => {
    spots.set(panel.id, spot);
    // Only once, as it opens: where it was placed is kept for it from then on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const onResize = () => setSpot((now) => clamp(now));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  /* Dragged by its header, not from its buttons and links, or sized from its corner. A height starts as tall as it is. */
  const begin = (mode: "move" | "size", e: PointerEvent<HTMLElement>) => {
    if (phone || maximized || e.button !== 0 || (mode === "move" && (e.target as HTMLElement).closest("a, button"))) return;
    const height = spot.height ?? el.current?.offsetHeight ?? null;
    pointer.current = { mode, x: e.clientX, y: e.clientY, from: { ...spot, height } };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const startMove = (e: PointerEvent<HTMLElement>) => begin("move", e);
  const startSize = (e: PointerEvent<HTMLElement>) => begin("size", e);
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const p = pointer.current;
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    remember(
      clamp(
        p.mode === "move"
          ? { ...p.from, left: p.from.left + dx, top: p.from.top + dy, height: spot.height }
          : { ...p.from, width: p.from.width + dx, height: (p.from.height ?? MIN_HEIGHT) + dy },
      ),
    );
  };
  const onPointerUp = () => {
    pointer.current = null;
  };
  const drag = { onPointerMove, onPointerUp, onPointerCancel: onPointerUp };

  /* Focus moves into it as it opens and whenever it shows something else, so the keyboard reads on from where the reader chose. Closing it hands focus back to what opened it. */
  const opener = useRef<Element | null>(null);
  useLayoutEffect(() => {
    opener.current = document.activeElement;
    return () => {
      const back = opener.current;
      if (back instanceof HTMLElement && back.isConnected) back.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    el.current?.focus({ preventScroll: true });
  }, [at.kind, at.id]);

  /*
   * Opening, it grows out of where the reader pressed, the link or the tray's
   * tab that opened it, or a phone's sheet slides up; and it's known by its
   * ID, for closing and minimizing to move it.
   */
  useLayoutEffect(() => {
    const node = el.current;
    if (!node) return;
    elements.set(panel.id, { el: node, sheet: phone });
    if (!lessMotion()) {
      const r = node.getBoundingClientRect();
      const fresh = Date.now() - pressed.at < 1000;
      const origin = fresh ? `${pressed.x - r.left}px ${pressed.y - r.top}px` : "50% 0";
      node.animate(
        phone
          ? [{ transform: "translateY(100%)" }, { transform: "none" }]
          : [
              { opacity: 0, transform: "scale(0.6)", transformOrigin: origin },
              { opacity: 1, transform: "none", transformOrigin: origin },
            ],
        { duration: OPEN_MS, easing: EASE_OUT },
      );
    }
    return () => {
      elements.delete(panel.id);
    };
    // Only as it opens, and its element is the same from then on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Maximized or restored, it glides from where it was to where it is, drawn there at once and moved back over its way. */
  useLayoutEffect(() => {
    const node = el.current;
    const from = before.get(panel.id);
    before.delete(panel.id);
    if (!node || !from || lessMotion()) return;
    const to = node.getBoundingClientRect();
    if (!to.width || !to.height) return;
    node.animate(
      [
        {
          transformOrigin: "0 0",
          transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`,
        },
        { transformOrigin: "0 0", transform: "none" },
      ],
      { duration: RESIZE_MS, easing: EASE_OUT },
    );
  }, [maximized, panel.id]);

  const close = () => closePanel(panel.id);
  const kind = isFeedback(at) ? FEEDBACK_KINDS[at.kind] : isUpdate(at) ? UPDATE_KINDS[at.kind] : PEEK_KINDS[at.kind].one;
  const placed = phone
    ? { zIndex: z }
    : maximized
      ? { zIndex: z, left: EDGE, top: EDGE, width: `calc(100vw - ${2 * EDGE}px)`, height: `calc(100vh - ${2 * EDGE}px)` }
      : {
          zIndex: z,
          left: spot.left,
          top: spot.top,
          width: spot.width,
          height: spot.height ?? undefined,
          maxHeight: `calc(100vh - ${spot.top + EDGE}px)`,
        };

  /* A window's controls: minimize and maximize where there's room for windows, then close. */
  const controls = (
    <Box sx={{ display: "flex", alignItems: "center", gap: "2px", mr: -0.5 }}>
      {phone ? null : (
        <>
          <Tooltip title="Minimize">
            <Box component="button" type="button" sx={headButtonSx} onClick={() => shrinkToTray(panel.id)} aria-label="Minimize">
              <RemoveRoundedIcon sx={{ fontSize: 18 }} />
            </Box>
          </Tooltip>
          <Tooltip title={maximized ? "Restore" : "Maximize"}>
            <Box
              component="button"
              type="button"
              sx={headButtonSx}
              onClick={() => toggleMax(panel.id, maximized)}
              aria-label={maximized ? "Restore" : "Maximize"}
            >
              {maximized ? <FilterNoneRoundedIcon sx={{ fontSize: 14, transform: "scaleX(-1)" }} /> : <CropSquareRoundedIcon sx={{ fontSize: 16 }} />}
            </Box>
          </Tooltip>
        </>
      )}
      <Tooltip title="Close">
        <Box component="button" type="button" sx={[headButtonSx, closeSx]} onClick={close} aria-label="Close">
          <CloseRoundedIcon sx={{ fontSize: 18 }} />
        </Box>
      </Tooltip>
    </Box>
  );

  return (
    <Box
      component="aside"
      ref={el}
      role="dialog"
      aria-modal="false"
      aria-label={`${kind}: ${s?.title ?? nameOf(at)}`}
      tabIndex={-1}
      data-peek={panel.id}
      onPointerDownCapture={() => (front ? undefined : frontPanel(panel.id))}
      onFocusCapture={() => (front ? undefined : frontPanel(panel.id))}
      sx={[peekSx, front ? frontSx : null]}
      style={placed}
    >
      <Box
        sx={[headSx, maximized ? { cursor: "default", "&:active": { cursor: "default" } } : null]}
        onPointerDown={startMove}
        onDoubleClick={(e) => !phone && !(e.target as HTMLElement).closest("a, button") && toggleMax(panel.id, maximized)}
        {...drag}
      >
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {isFeedback(at) ? (
            <FeedbackPeekHead at={at} after={controls} />
          ) : isUpdate(at) ? (
            <UpdatePeekHead at={at} after={controls} />
          ) : s ? (
            <PeekHead at={at} after={controls} />
          ) : (
            <Box sx={{ display: "flex", justifyContent: "flex-end" }}>{controls}</Box>
          )}
        </Box>
      </Box>
      <Box sx={bodySx}>
        {path.length > 1 ? <PeekPath state={state} here={page ? here : null} path={path} /> : null}
        {isFeedback(at) ? (
          <FeedbackPeekBody key={`${at.kind}:${at.id}`} state={state} at={at} here={page && here ? here : undefined} />
        ) : isUpdate(at) ? (
          <UpdatePeekBody key={`${at.kind}:${at.id}`} state={state} at={at} here={page && here ? here : undefined} />
        ) : s ? (
          <PeekBody
            state={state}
            at={at}
            summary={s}
            here={parent && !samePeek(parent, at) ? parent : undefined}
            hereName={parent && (path.length > 1 || !page) ? docName(state, parent) : undefined}
          />
        ) : (
          <Box component="p" sx={{ color: "text.secondary" }}>
            It isn&rsquo;t in the projects showing.
          </Box>
        )}
        {!isDoc(at) || isBuiltIn(at.kind) ? null : (
          <Box component="footer" sx={{ pt: 0.5 }}>
            <OpenPage href={docHref(at.kind, at.id)} />
          </Box>
        )}
      </Box>
      {phone || maximized ? null : (
        <Box aria-hidden sx={sizeSx} onPointerDown={startSize} {...drag}>
          <svg width="10" height="10" viewBox="0 0 10 10">
            <path d="M9 1 1 9M9 5 5 9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </Box>
      )}
    </Box>
  );
}

/*
 * How a peek opened from another was reached: the page, then each peek it
 * was opened through, one from the next, up to the one it was opened from.
 * What it shows is its own title, so it isn't repeated. Each peek along it
 * brings that one forward, opening it again if it was closed.
 */
function PeekPath({ state, here, path }: { state: DocqetState; here: PeekAt | null; path: PanelAt[] }) {
  const nameOf = useNameOf(state);
  return (
    <Box component="nav" aria-label="How it was reached" sx={pathSx}>
      {here ? (
        <Box component="span" sx={crumbSx}>
          <KindIcon kind={here.kind} size={13} />
          <Box component="span" sx={crumbNameSx}>
            {nameOf(here)}
          </Box>
        </Box>
      ) : null}
      {path.slice(0, -1).map((p, i) => (
        <Box component="span" key={`${i}:${p.kind}:${p.id}`} sx={{ display: "contents" }}>
          {here || i ? (
            <Box component="span" aria-hidden sx={{ color: "text.disabled" }}>
              ›
            </Box>
          ) : null}
          <Tooltip title="Bring it forward">
            <Box component="button" type="button" sx={[crumbSx, crumbButtonSx]} onClick={() => openPeek(path.slice(0, i + 1))}>
              <KindIcon kind={p.kind} size={13} />
              <Box component="span" sx={crumbNameSx}>
                {nameOf(p)}
              </Box>
            </Box>
          </Tooltip>
        </Box>
      ))}
    </Box>
  );
}

/*
 * Fixed in the window, over everything but the scope's panel, dialogs and
 * popovers: its header, then what it shows, scrolling inside it once it's
 * taller than the room it has, and its corner to size it by. On a phone, a
 * sheet across the bottom, up to a little over half the window.
 */
const peekSx: SystemStyleObject<Theme> = {
  position: "fixed",
  display: "flex",
  flexDirection: "column",
  overflow: "hidden",
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  boxShadow: (t) => t.vars.palette.surface.shadow,
  outline: "none",
  /* A phone's sheet is pinned to the bottom; elsewhere, where it's put, as tall as what it shows. */
  top: { xs: "auto", sm: "auto" },
  right: { xs: 0, sm: "auto" },
  bottom: { xs: 0, sm: "auto" },
  left: { xs: 0, sm: "auto" },
  maxHeight: { xs: "60%", sm: "none" },
  borderRadius: { xs: "14px 14px 0 0", sm: "10px" },
  borderWidth: { xs: "1px 0 0", sm: "1px" },
};

/* How it was reached, in a line that wraps, small, over what it shows. */
const pathSx: SystemStyleObject<Theme> = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "2px 6px",
  fontSize: 12,
  color: "text.secondary",
};

const crumbSx: SystemStyleObject<Theme> = { display: "inline-flex", alignItems: "center", gap: 0.5, minWidth: 0, maxWidth: 160 };
const crumbNameSx: SystemStyleObject<Theme> = { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
const crumbButtonSx: SystemStyleObject<Theme> = {
  p: 0,
  font: "inherit",
  color: "inherit",
  bgcolor: "transparent",
  border: 0,
  cursor: "pointer",
  "&:hover": { color: "primary.main" },
};

/* The one in front, edged a little firmer, so it's plain which Esc closes. */
const frontSx: SystemStyleObject<Theme> = { borderColor: { sm: "surface.borderStrong" } };

/* Its title bar, as a window's: a strip of its own above what it shows. */
const headSx: SystemStyleObject<Theme> = {
  flex: "none",
  display: "flex",
  alignItems: "center",
  gap: 0.5,
  minHeight: 40,
  pl: 1.5,
  pr: 1,
  bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 4%, ${t.vars.palette.background.paper})`,
  borderBottom: 1,
  borderColor: "divider",
  cursor: { sm: "grab" },
  touchAction: { sm: "none" },
  userSelect: "none",
  "&:active": { cursor: { sm: "grabbing" } },
};

const bodySx: SystemStyleObject<Theme> = {
  flex: "1 1 auto",
  minHeight: 0,
  overflowY: "auto",
  display: "flex",
  flexDirection: "column",
  gap: 1.5,
  px: 2,
  pt: 1.5,
  pb: 2,
};

/* Close, red under the pointer, as a window's is. */
const closeSx: SystemStyleObject<Theme> = { "&:hover": { color: "error.contrastText", bgcolor: "error.main" } };

/* Along the bottom of the window, from its right, over whatever's there, the newest last. */
const traySx: SystemStyleObject<Theme> = {
  position: "fixed",
  zIndex: Z_BASE + 20,
  left: EDGE,
  right: EDGE,
  bottom: EDGE,
  display: "flex",
  flexWrap: "wrap-reverse",
  justifyContent: "flex-end",
  gap: 0.75,
  pointerEvents: "none",
  "& > *": { pointerEvents: "auto" },
};

/* A minimized peek's tab: its kind and name, which restore it, and its close. */
const tabSx: SystemStyleObject<Theme> = {
  animation: "peek-tab-in 200ms cubic-bezier(0.2, 0.8, 0.2, 1)",
  "@keyframes peek-tab-in": { from: { opacity: 0, transform: "translateY(8px) scale(0.9)" }, to: { opacity: 1, transform: "none" } },
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
  display: "flex",
  alignItems: "center",
  gap: 0.25,
  maxWidth: 240,
  height: 36,
  pl: 1,
  pr: 0.5,
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  borderRadius: "8px",
  boxShadow: (t) => t.vars.palette.surface.shadow,
};

const tabRestoreSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "center",
  gap: 0.75,
  minWidth: 0,
  height: 28,
  px: 0.5,
  font: "inherit",
  fontSize: 13,
  fontWeight: 600,
  color: "text.primary",
  bgcolor: "transparent",
  border: 0,
  borderRadius: "5px",
  cursor: "pointer",
  "&:hover": { bgcolor: "surface.accentSoft" },
};

/* The corner it's sized from. */
const sizeSx: SystemStyleObject<Theme> = {
  position: "absolute",
  right: 0,
  bottom: 0,
  display: "grid",
  placeItems: "center",
  width: 18,
  height: 18,
  color: "text.disabled",
  cursor: "nwse-resize",
  touchAction: "none",
  "&:hover": { color: "text.secondary" },
};
