import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { createContext, useContext, type ReactElement, type ReactNode } from "react";

const cleared = {
  padding: 0,
  maxWidth: "none",
  backgroundColor: "transparent",
  border: 0,
  boxShadow: "none",
  whiteSpace: "normal",
};

/*
 * The popover a stability mark, a maturity, or a DateTime opens on hover, focus, or tap,
 * and an app's own, for what a word on its page means.
 * Its content draws its own card (DetailsCard), so the tooltip's is cleared.
 * `hoverOnly` is for something a tap does something else on, such as a table row: it opens
 * after a moment on hover, lets the pointer through to what's under it, and never on a tap.
 */
export type DetailsPopoverProps = {
  /** What it opens: a DetailsCard. */
  title: ReactNode;
  hoverOnly?: boolean;
  /** Whether the pointer can move into it, to click a link, even when it's `hoverOnly`. */
  interactive?: boolean;
  /** What it opens over, which takes focus (`tabIndex={0}` on a span) and shows `cursor: help`. */
  children: ReactElement;
};

/*
 * Turns popovers off for everything inside, as in tabs and other controls for
 * choosing, where hovering shouldn't open anything over what's being chosen.
 */
const PopoversOff = createContext(false);
export const usePopoversOff = () => useContext(PopoversOff);
export function NoPopovers({ children }: { children: ReactNode }) {
  return <PopoversOff.Provider value>{children}</PopoversOff.Provider>;
}

/*
 * Whether what's in a popover can be clicked: not in a `hoverOnly` one, which
 * lets the pointer through to what's under it, so a link there renders as
 * plain text. Popovers are tooltips, which the keyboard can't move into, so
 * a link in one is only ever a shortcut to something reachable elsewhere.
 */
const PopoverLinks = createContext(true);
export const usePopoverLinks = () => useContext(PopoverLinks);

export function DetailsPopover({ title, hoverOnly = false, interactive = false, children }: DetailsPopoverProps) {
  if (useContext(PopoversOff)) return children;
  return (
    <Tooltip
      describeChild
      enterTouchDelay={0}
      leaveTouchDelay={8000}
      enterDelay={hoverOnly ? 250 : 100}
      enterNextDelay={0}
      disableInteractive={hoverOnly && !interactive}
      disableTouchListener={hoverOnly}
      title={<PopoverLinks.Provider value={!hoverOnly || interactive}>{title}</PopoverLinks.Provider>}
      slotProps={{
        tooltip: {
          /* Cleared in dark too: a theme's dark tooltip styles sit behind a
             more specific selector than plain sx, and would draw the
             tooltip's own box around the card's corners. */
          sx: (theme) => ({ ...cleared, ...theme.applyStyles("dark", cleared) }),
        },
      }}
    >
      {children}
    </Tooltip>
  );
}

/* The popover's card, or with `card={false}` just its text, for a card of your own. */
export type DetailsCardProps = { card: boolean; /** The card's width, for longer content. */ width?: number; children: ReactNode };

export function DetailsCard({ card, width = 300, children }: DetailsCardProps) {
  return (
    <Box
      sx={[
        {
          boxSizing: "border-box",
          fontSize: card ? 12.5 : 14,
          fontWeight: 400,
          lineHeight: 1.5,
          textAlign: "left",
          color: "text.primary",
        },
        card && {
          width,
          maxWidth: "calc(100vw - 24px)",
          px: 2,
          py: 1.75,
          bgcolor: "background.paper",
          border: 1,
          borderColor: "divider",
          borderRadius: 2.5,
          boxShadow: 8,
        },
      ]}
    >
      {children}
    </Box>
  );
}

/* The small uppercase line a popover opens with. */
export type DetailsEyebrowProps = { children: ReactNode };

export function DetailsEyebrow({ children }: DetailsEyebrowProps) {
  return (
    <Box
      sx={{
        fontSize: "0.84em",
        fontWeight: 600,
        letterSpacing: "0.1em",
        textTransform: "uppercase",
        color: "text.secondary",
      }}
    >
      {children}
    </Box>
  );
}

/*
 * The small uppercase label over a part of a popover, such as "Riskiest" or
 * "6 capabilities by level", fainter and smaller than the eyebrow. It spans
 * every column where it heads a grid, as in RiskWorkings.
 */
export const detailsHeadSx: SystemStyleObject<Theme> = {
  gridColumn: "1 / -1",
  mt: 1,
  fontSize: "0.78em",
  fontWeight: 600,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: "text.disabled",
};

/* `icon`, the mark of what it counts, such as a gap's, goes before it, so what a spread is of reads at a glance. */
export function DetailsHead({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  if (!icon) return <Box sx={detailsHeadSx}>{children}</Box>;
  return (
    <Box sx={[detailsHeadSx, { display: "flex", alignItems: "center", gap: 0.75 }]}>
      {icon}
      <span>{children}</span>
    </Box>
  );
}

/*
 * How a figure in a popover is worked out, closing it: a soft panel headed
 * "How it's worked out", in small type. Maturity's, exposure's and
 * readiness's popovers each end with one, so they read alike.
 */
export function DetailsWorkings({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 0.75,
        mt: 1.75,
        px: 1.5,
        py: 1.25,
        fontSize: "0.92em",
        color: "text.secondary",
        bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 5%, transparent)`,
        borderRadius: "8px",
      }}
    >
      <Box sx={{ fontSize: "0.84em", fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "text.disabled" }}>
        How it&rsquo;s worked out
      </Box>
      {children}
    </Box>
  );
}
