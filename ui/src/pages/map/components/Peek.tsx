import { useEffect, type ReactNode, type Ref } from "react";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import BoltOutlinedIcon from "@mui/icons-material/BoltOutlined";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import FilterListRoundedIcon from "@mui/icons-material/FilterListRounded";
import WidgetsOutlinedIcon from "@mui/icons-material/WidgetsOutlined";
import { ConceptIcon } from "../../../components/Concepts";
import { AreaIcon } from "../../../components/names";
import { PersonaIcon } from "../../../components/Personas";
import { OpenPage, PeekBody, PeekHead, headButtonSx, linkSx } from "../../../components/peek/PeekBody";
import { summarize } from "../../../components/peek/summary";
import { docHref, isBuiltIn, samePeek, type PeekAt } from "../../../routes";
import type { DocqetState, Pick } from "../../../state";
import { panelSx } from "./Canvas";
import { filterable } from "../kinds";
import type { Coloring } from "./coloring";

export { linkSx };

/* Each kind's icon and name, as the map's filter bar says them. */
export const PICK_KINDS: Record<Pick["kind"], { one: string; icon: (size: number) => ReactNode }> = {
  area: { one: "Area", icon: (size) => <AreaIcon size={size} /> },
  feature: { one: "Feature", icon: (size) => <WidgetsOutlinedIcon sx={{ fontSize: size, color: "secondary.main" }} /> },
  capability: { one: "Capability", icon: (size) => <BoltOutlinedIcon sx={{ fontSize: size, color: "primary.main" }} /> },
  concept: { one: "Concept", icon: (size) => <ConceptIcon size={size} /> },
  persona: { one: "Persona", icon: (size) => <PersonaIcon size={size} /> },
};

/*
 * The peek docked on a map: a slim panel at its right for whatever was
 * clicked on it, its content the peek's own (see PeekBody), the same for
 * every kind and whatever the map is colored by, with where it stands
 * picking out the map's coloring, and the way to its page. It can filter
 * the map to itself, where the map can be filtered. Esc or its close button
 * closes it. On a phone, it's a sheet across the bottom of the map instead,
 * which `ref` lets the map keep what it shows above.
 */
export default function Peek({
  state,
  at,
  onClose,
  filtering,
  onFilter,
  coloring,
  onColoring,
  here,
  ref,
}: {
  state: DocqetState;
  at: PeekAt;
  onClose: () => void;
  /* Whether the map is filtered to it, and filtering to it or not, where the map can be filtered. */
  filtering?: boolean;
  onFilter?: () => void;
  /* What the map's cards are colored by, picked out where it stands, and coloring them by another. */
  coloring: Coloring;
  onColoring: (coloring: Coloring) => void;
  /* The doc whose map it's on, for how what it shows relates to it. */
  here?: PeekAt;
  ref?: Ref<HTMLElement>;
}) {
  /* Esc closes it, unless it's closing a popover or clearing the search. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || (e.target as HTMLElement).closest?.(".search, .MuiPopover-root, .MuiDialog-root")) return;
      if (e.target instanceof HTMLInputElement && e.target.value) return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const s = summarize(state, at);
  if (!s) return null;
  const mapPick = at.kind === "gap" || at.kind === "tradeoff" || at.kind === "decision" || isBuiltIn(at.kind) ? null : { kind: at.kind, id: at.id };

  return (
    <Box component="aside" ref={ref} sx={[panelSx, peekSx]} data-no-pan aria-label={`${s.title}`}>
      <PeekHead
        at={at}
        after={
          <Box component="button" type="button" sx={[headButtonSx, { mr: -1 }]} onClick={onClose} aria-label="Close">
            <CloseRoundedIcon sx={{ fontSize: 18 }} />
          </Box>
        }
      />
      <PeekBody state={state} at={at} summary={s} here={here && !samePeek(here, at) ? here : undefined} coloring={{ value: coloring, onChange: onColoring }} />
      <Box component="footer" sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1, pt: 0.5 }}>
        <OpenPage href={docHref(at.kind, at.id)} />
        {mapPick && filterable(mapPick) && onFilter ? (
          <Box component="button" type="button" sx={filterButtonSx} aria-pressed={filtering} onClick={onFilter}>
            <FilterListRoundedIcon sx={{ fontSize: 15 }} />
            {filtering ? "Stop filtering to this" : "Filter the map to this"}
          </Box>
        ) : null}
      </Box>
    </Box>
  );
}

/* How much of the canvas's right edge the peek covers, with the room around it: its width, and 12px either side. On a phone it's a sheet across the bottom instead. */
export const PEEK_ROOM = 340 + 24;

/*
 * At the right of the map, above the zoom controls, its height its content's.
 * On a phone, a sheet across the map's bottom, over the zoom controls, as
 * tall as its content up to a little over half the map.
 */
const peekSx: SystemStyleObject<Theme> = {
  position: "absolute",
  zIndex: 5,
  display: "flex",
  flexDirection: "column",
  gap: 1.5,
  p: "12px 16px 16px",
  overflowY: "auto",
  bgcolor: "background.paper",
  top: { xs: "auto", sm: 12 },
  right: { xs: 0, sm: 12 },
  bottom: { xs: 0, sm: "auto" },
  left: { xs: 0, sm: "auto" },
  width: { xs: "auto", sm: 340 },
  maxWidth: { sm: "calc(100% - 24px)" },
  maxHeight: { xs: "55%", sm: "calc(100% - 24px)" },
  borderRadius: { xs: "14px 14px 0 0", sm: "8px" },
  borderWidth: { xs: "1px 0 0", sm: "1px" },
};

const filterButtonSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  gap: "5px",
  p: "4px 6px",
  font: "inherit",
  fontSize: 12.5,
  color: "text.secondary",
  bgcolor: "transparent",
  border: 0,
  borderRadius: "5px",
  cursor: "pointer",
  "&:hover": { color: "text.primary", bgcolor: "surface.accentSoft" },
  "&[aria-pressed=true]": { color: "primary.main" },
};
