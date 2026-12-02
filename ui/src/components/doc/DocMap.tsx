// docqet:implements capability:see-one-thing-on-a-map
import { useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import Box from "@mui/material/Box";
import Dialog from "@mui/material/Dialog";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import useMediaQuery from "@mui/material/useMediaQuery";
import type { Theme } from "@mui/material/styles";
import { KindIcon } from "../indexParts";
import { LEFT_KINDS, LeftMark, type LeftKind } from "../left/LeftMark";
import type { DocKind } from "../../routes";

/* The doc a page is about, as its map shows it at the center: its kind's mark, its kind, and its name. */
export type MapHere = { icon: ReactNode; kind: string; name: string };

type Centered = Exclude<DocKind, "gap" | "decision" | "tradeoff">;
const CENTERED_NAMES: Record<Centered, string> = {
  area: "Area",
  feature: "Feature",
  capability: "Capability",
  concept: "Concept",
  persona: "Persona",
  problem: "Problem",
  constraint: "Constraint",
  initiative: "Initiative",
  mechanism: "Mechanism",
  component: "Component",
  rule: "Rule",
};

/* A doc at the center of its map, by its kind, a gap by which kind of gap, and its name. */
export function hereOf(kind: Centered | LeftKind, name: string): MapHere {
  if (kind in LEFT_KINDS) return { icon: <LeftMark kind={kind as LeftKind} size={16} decorative />, kind: LEFT_KINDS[kind as LeftKind].one, name };
  return { icon: <KindIcon kind={kind as Centered} size={16} />, kind: CENTERED_NAMES[kind as Centered], name };
}

/* A line from the doc at the center to one of the groups around it, by the group's label. */
type Line = { label: string; d: string };

/*
 * A doc's own map, over its page: the doc at the center, and around it what
 * it's related to, a card for each way it's related, joined to it by a line
 * and named for how, such as "Who has it". The cards are the page's Related
 * rail, `related`, the same groups in the same order, so the map and the rail
 * never disagree: the first half, the problem space and the product, on the
 * left, and the rest, how it's built, the work and the risks, on the right,
 * as CSS columns balance them. A link in it goes to that doc's page and
 * closes the map. On a phone it's the doc, then each group under it, with no
 * lines.
 */
export function DocMap({ here, related, open, onClose }: { here: MapHere; related: ReactNode; open: boolean; onClose: () => void }) {
  const phone = useMediaQuery((t: Theme) => t.breakpoints.down("sm"));
  const narrow = useMediaQuery((t: Theme) => t.breakpoints.down("md"));
  /* Following a link inside goes to its page, so the map closes. */
  const onClick = (e: MouseEvent) => {
    if ((e.target as Element).closest("a[href]")) onClose();
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen={phone}
      fullWidth
      maxWidth="lg"
      aria-label={`Map of ${here.name}`}
      slotProps={{ paper: { sx: { height: phone ? "100%" : "calc(100% - 64px)", display: "flex", flexDirection: "column" } } }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, pl: 2.5, pr: 1, py: 1, borderBottom: 1, borderColor: "divider" }}>
        <Box sx={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600, color: "text.secondary", overflowWrap: "anywhere" }}>
          What it&rsquo;s related to, and how
        </Box>
        <Tooltip title="Close">
          <IconButton aria-label="Close" onClick={onClose}>
            <CloseRoundedIcon />
          </IconButton>
        </Tooltip>
      </Box>
      <Box onClick={onClick} sx={{ flex: 1, minHeight: 0, overflow: "auto", display: "flex", p: { xs: 2, sm: 3 } }}>
        <Spread here={here} related={related} lines={!narrow} />
      </Box>
    </Dialog>
  );
}

/* How wide the doc at the center is, and the room either side of it for lines to curve in. */
const CENTER_WIDTH = 240;
const CENTER_ROOM = 64;
/* How far down a group's card its line meets it: beside its label. */
const LINE_AT = 17;

/*
 * The doc at the center, the groups either side, and the lines between,
 * measured from where the groups land and measured again whenever any of it
 * changes size, such as a group showing more of what's in it.
 */
function Spread({ here, related, lines }: { here: MapHere; related: ReactNode; lines: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const center = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState<Line[]>([]);
  const [empty, setEmpty] = useState(false);
  const [hot, setHot] = useState<string | null>(null);

  useLayoutEffect(() => {
    const el = box.current;
    const mid = center.current;
    if (!el || !mid) return;
    const measure = () => {
      const groups = [...el.querySelectorAll<HTMLElement>("[data-related]")];
      setEmpty(groups.length === 0);
      if (!lines) return setDrawn([]);
      const b = el.getBoundingClientRect();
      const c = mid.getBoundingClientRect();
      const y1 = c.top + c.height / 2 - b.top;
      setDrawn(
        groups.map((g) => {
          const r = g.getBoundingClientRect();
          const left = r.right <= c.left;
          const x1 = (left ? c.left : c.right) - b.left;
          const x2 = (left ? r.right : r.left) - b.left;
          const y2 = r.top - b.top + LINE_AT;
          const bend = (x2 - x1) / 2;
          return { label: g.dataset.related ?? "", d: `M${x1},${y1} C${x1 + bend},${y1} ${x2 - bend},${y2} ${x2},${y2}` };
        }),
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    el.querySelectorAll("[data-related]").forEach((g) => observer.observe(g));
    return () => observer.disconnect();
  }, [lines, related]);

  const onOver = (e: MouseEvent) => setHot((e.target as Element).closest<HTMLElement>("[data-related]")?.dataset.related ?? null);

  return (
    <Box
      ref={box}
      onMouseOver={onOver}
      onMouseLeave={() => setHot(null)}
      sx={{ position: "relative", m: "auto", width: "100%", maxWidth: 1100, minHeight: lines ? 160 : undefined }}
    >
      {lines ? (
        <Box
          component="svg"
          aria-hidden
          sx={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            overflow: "visible",
            pointerEvents: "none",
            "& path": { fill: "none", stroke: (t) => t.vars.palette.surface.borderStrong, strokeWidth: 1.5, transition: "stroke 120ms ease" },
            "& path.hot": { stroke: (t) => t.vars.palette.primary.main, strokeWidth: 2 },
          }}
        >
          {drawn.map((l) => (
            <path key={l.label} d={l.d} className={l.label === hot ? "hot" : undefined} />
          ))}
        </Box>
      ) : null}
      <Box
        ref={center}
        sx={[
          {
            zIndex: 1,
            width: CENTER_WIDTH,
            maxWidth: "100%",
            px: 2,
            py: 1.5,
            bgcolor: "background.paper",
            border: 1.5,
            borderColor: "primary.main",
            borderRadius: "12px",
            boxShadow: (t) => `0 0 0 4px ${t.vars.palette.surface.accentSoft}`,
          },
          lines ? { position: "absolute", left: "50%", top: "50%", transform: "translate(-50%, -50%)" } : { mx: "auto", mb: 2.5 },
        ]}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, mb: 0.5, fontSize: 12, fontWeight: 600, color: "text.secondary" }}>
          {here.icon}
          {here.kind}
        </Box>
        <Box component="h2" sx={{ fontSize: 16, fontWeight: 700, lineHeight: 1.3, overflowWrap: "anywhere" }}>
          {here.name}
        </Box>
      </Box>
      {empty ? (
        <Box
          component="p"
          sx={{
            position: lines ? "absolute" : undefined,
            top: "calc(50% + 56px)",
            width: "100%",
            textAlign: "center",
            fontSize: 13.5,
            color: "text.secondary",
          }}
        >
          Nothing showing is related to it yet.
        </Box>
      ) : null}
      {/* The rail's groups, each a card, balanced over two columns with the doc between them. */}
      <Box
        sx={{
          columnCount: lines ? 2 : 1,
          columnGap: lines ? `${CENTER_WIDTH + 2 * CENTER_ROOM}px` : 0,
          "& [data-related]": {
            breakInside: "avoid",
            position: "relative",
            mb: 2,
            px: 1.75,
            py: 1.25,
            bgcolor: "background.paper",
            border: 1,
            borderColor: "divider",
            borderRadius: "10px",
            transition: "border-color 120ms ease",
          },
          "& [data-related]:hover": { borderColor: "primary.main" },
        }}
      >
        {related}
      </Box>
    </Box>
  );
}
