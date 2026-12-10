import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { CapabilityLevel, Readiness } from "../../state";
import { DetailsPopover } from "../popovers/DetailsPopover";
import { MaturityDetails, maturityLabel } from "../popovers/MaturityDetails";
import type { FigureOf } from "../popovers/FigureParts";
import { MATURITY_BANDS, clampMaturity, maturityBand } from "./maturity";
import { RingGlyph } from "./RingGlyph";
import { levelColor } from "../stability/stability";

export type MaturityRingProps = {
  /** What it earns, 0 to 100; anything outside is clamped, and fractions rounded. */
  progress: number;
  /** What its levels alone would give, for the popover, where it's known. */
  declared?: number | null;
  /** What it's the maturity of: a feature, an area, a project, a persona, and so on, the tag its popover opens with. */
  of: FigureOf;
  /** How many started Capabilities it's worked out from. */
  count?: number;
  /** Which capabilities it counts, by how they relate to what it's of: "Theo uses". */
  from?: string;
  /** Its readiness, where it's known, for the popover's step that would lift maturity most. */
  readiness?: Readiness;
  /**
   * Diameter in px. 52 by default; 40 and up shows the percentage inside,
   * smaller (24 in a list row) shows it beside.
   */
  size?: number;
  /** Show "Maturity" and the count beside the ring, as at the top of a project's page. */
  labelled?: boolean;
  /** What it's worked out from, for the popover's spread: each Capability's level, null for a draft. */
  spread?: CapabilityLevel[];
  /**
   * Let the ring take keyboard focus, so its popover opens from the keyboard.
   * Pass `false` inside a button or link, such as a project's card.
   */
  focusable?: boolean;
  /**
   * Show its band's name after the ring, in the band's color, inside what
   * opens the popover, so hovering the name opens it too.
   */
  named?: boolean;
  /** A class for the ring and its name, for a layout that styles them, such as a header's stat. */
  className?: string;
};

const countLabel = (count: number) => `${count} ${count === 1 ? "capability" : "capabilities"}`;

/*
 * A Feature's or a project's maturity, what it earns, always as a ring (see
 * RingGlyph), so it never looks like a stability mark, with a popover
 * (hover, focus, or tap) saying how mature it is, of what its levels
 * declare, and what that means.
 */
export function MaturityRing({
  progress,
  declared,
  of,
  count,
  from,
  readiness,
  size = 52,
  labelled = false,
  spread,
  focusable = true,
  named = false,
  className,
}: MaturityRingProps) {
  const value = clampMaturity(progress);
  const band = maturityBand(value);

  return (
    <DetailsPopover
      hoverOnly={!focusable}
      title={<MaturityDetails progress={value} declared={declared} of={of} count={count} from={from} spread={spread} readiness={readiness} />}
    >
      <Box
        component="span"
        role="img"
        aria-label={`${maturityLabel(of, count)}: ${value}%, ${MATURITY_BANDS[band]}`}
        tabIndex={focusable ? 0 : undefined}
        className={className}
        sx={[
          {
            display: "inline-flex",
            alignItems: "center",
            gap: 1.5,
            verticalAlign: "middle",
            borderRadius: 999,
            cursor: "help",
            "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 2 },
          },
          named && { gap: 1, fontSize: 13.5 },
          named && levelColor(band),
        ]}
      >
        <RingGlyph progress={value} size={size} />
        {named ? <strong aria-hidden>{MATURITY_BANDS[band]}</strong> : null}
        {labelled ? (
          <Box component="span" aria-hidden sx={{ display: "flex", flexDirection: "column" }}>
            <Typography component="span" variant="subtitle2" sx={{ lineHeight: 1.3 }}>
              Maturity
            </Typography>
            {count === undefined ? null : (
              <Typography component="span" variant="caption" sx={{ color: "text.secondary" }}>
                {countLabel(count)}
              </Typography>
            )}
          </Box>
        ) : null}
      </Box>
    </DetailsPopover>
  );
}
