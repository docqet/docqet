// docqet:implements capability:peek-at-a-related-doc
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import useMediaQuery from "@mui/material/useMediaQuery";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import DragIndicatorRoundedIcon from "@mui/icons-material/DragIndicatorRounded";
import { OpenPage, PeekBody, PeekHead, headButtonSx } from "./PeekBody";
import { PEEK_KINDS, summarize } from "./summary";
import { peeksOf, samePeek, setPeeks, useLocation, type PeekAt, type Route } from "../../routes";
import type { DocqetState } from "../../state";

/* Where the panel was left, from the top left of the view, kept while the app is open so every peek opens where the last one was. None until it's first moved: it opens at the top right. */
type Spot = { left: number; top: number };
let lastSpot: Spot | null = null;

/* How much of the panel stays in the view however far it's dragged: its header, at least. */
const KEEP = 48;

/*
 * A peek over a doc's page: whatever doc a link on the page names, opened in
 * a panel that floats over the page rather than leaving it, so the page
 * stays as the reader left it, its tab, scroll and filters, and leaving it
 * is a choice, through Open page or a link opened in a new tab. It's in the
 * address (see `setPeeks`), so back closes it, and a reload or a link keeps
 * it.
 *
 * Nothing behind it is covered over or blocked: it can be dragged by its
 * header anywhere in the view, and opens where it was last left. Links in it
 * peek on from it, and its back button returns to what it showed before.
 * How what it shows relates to the page heads it. Esc or its close button
 * closes it, handing focus back to what opened it. On a phone it's a sheet
 * across the bottom instead, as the map's peek is.
 */
export default function FloatingPeek({ state, route }: { state: DocqetState; route: Route }) {
  const { search } = useLocation();
  const stack = route.kind === "doc" ? peeksOf(search) : [];
  const at = stack.at(-1);
  if (route.kind !== "doc" || !at) return null;
  return <Panel state={state} here={{ kind: route.doc, id: route.id }} stack={stack} />;
}

function Panel({ state, here, stack }: { state: DocqetState; here: PeekAt; stack: PeekAt[] }) {
  const phone = useMediaQuery((t: Theme) => t.breakpoints.down("sm"));
  const panel = useRef<HTMLElement>(null);
  const [spot, setSpot] = useState<Spot | null>(lastSpot);
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  const at = stack.at(-1)!;
  const s = summarize(state, at);
  const close = () => setPeeks([]);

  /* Within the view, its header at least, wherever it's put, and again when the view changes size. */
  const clamp = (want: Spot): Spot => {
    const el = panel.current;
    const view = el?.offsetParent as HTMLElement | null;
    if (!el || !view) return want;
    return {
      left: Math.min(Math.max(0, want.left), Math.max(0, view.clientWidth - el.offsetWidth)),
      top: Math.min(Math.max(0, want.top), Math.max(0, view.clientHeight - KEEP)),
    };
  };
  const place = (want: Spot) => {
    const next = clamp(want);
    lastSpot = next;
    setSpot(next);
  };
  useEffect(() => {
    if (phone) return;
    const onResize = () => lastSpot && place(lastSpot);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  });

  /* Dragged by its header, but not from its buttons and links. */
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    const el = panel.current;
    if (phone || !el || e.button !== 0 || (e.target as HTMLElement).closest("a, button")) return;
    drag.current = { dx: e.clientX - el.offsetLeft, dy: e.clientY - el.offsetTop };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (drag.current) place({ left: e.clientX - drag.current.dx, top: e.clientY - drag.current.dy });
  };
  const onPointerUp = () => {
    drag.current = null;
  };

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
    panel.current?.focus({ preventScroll: true });
  }, [at.kind, at.id]);

  /* Esc closes it, unless it's closing a popover or a dialog, or clearing a search. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || (e.target as HTMLElement).closest?.(".search, .MuiPopover-root, .MuiDialog-root, .MuiDrawer-root"))
        return;
      if (e.target instanceof HTMLInputElement && e.target.value) return;
      setPeeks([]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const kind = PEEK_KINDS[at.kind].one;
  /* Once moved, as tall as the room under it, so it scrolls inside rather than running off the view. */
  const placed = !phone && spot ? { left: spot.left, top: spot.top, right: "auto", maxHeight: `calc(100% - ${spot.top + 12}px)` } : undefined;

  return (
    <Box
      component="aside"
      ref={panel}
      role="dialog"
      aria-modal="false"
      aria-label={`${kind}: ${s?.title ?? at.id}`}
      tabIndex={-1}
      data-peek
      sx={peekSx}
      style={placed}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 0.5,
          mx: -0.75,
          mt: -0.5,
          cursor: { sm: "grab" },
          touchAction: { sm: "none" },
          "&:active": { cursor: { sm: "grabbing" } },
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <DragIndicatorRoundedIcon aria-hidden sx={{ display: { xs: "none", sm: "block" }, fontSize: 16, color: "text.disabled", flex: "none" }} />
        {stack.length > 1 ? (
          <Tooltip title={`Back to ${summarize(state, stack.at(-2)!)?.title ?? "what it showed before"}`}>
            <Box component="button" type="button" sx={headButtonSx} onClick={() => setPeeks(stack.slice(0, -1))} aria-label="Back">
              <ArrowBackRoundedIcon sx={{ fontSize: 18 }} />
            </Box>
          </Tooltip>
        ) : null}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {s ? (
            <PeekHead
              state={state}
              at={at}
              summary={s}
              after={
                <Tooltip title="Close">
                  <Box component="button" type="button" sx={headButtonSx} onClick={close} aria-label="Close">
                    <CloseRoundedIcon sx={{ fontSize: 18 }} />
                  </Box>
                </Tooltip>
              }
            />
          ) : (
            <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
              <Box component="button" type="button" sx={headButtonSx} onClick={close} aria-label="Close">
                <CloseRoundedIcon sx={{ fontSize: 18 }} />
              </Box>
            </Box>
          )}
        </Box>
      </Box>
      {s ? (
        <PeekBody state={state} at={at} summary={s} here={samePeek(here, at) ? undefined : here} />
      ) : (
        <Box component="p" sx={{ color: "text.secondary" }}>
          It isn&rsquo;t in the projects showing.
        </Box>
      )}
      <Box component="footer" sx={{ pt: 0.5 }}>
        <OpenPage at={at} />
      </Box>
    </Box>
  );
}

/*
 * At the top right of the view, over the page, until it's moved, as wide as
 * the map's peek and as tall as its content, scrolling inside past the
 * view's height. On a phone, a sheet across the bottom, up to a little over
 * half the view.
 */
const peekSx: SystemStyleObject<Theme> = {
  position: "absolute",
  zIndex: 20,
  display: "flex",
  flexDirection: "column",
  gap: 1.5,
  p: "12px 16px 16px",
  overflowY: "auto",
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  boxShadow: (t) => t.vars.palette.surface.shadow,
  outline: "none",
  top: { xs: "auto", sm: 12 },
  right: { xs: 0, sm: 12 },
  bottom: { xs: 0, sm: "auto" },
  left: { xs: 0, sm: "auto" },
  width: { xs: "auto", sm: 360 },
  maxWidth: { sm: "calc(100% - 24px)" },
  maxHeight: { xs: "60%", sm: "calc(100% - 24px)" },
  borderRadius: { xs: "14px 14px 0 0", sm: "10px" },
  borderWidth: { xs: "1px 0 0", sm: "1px" },
};
