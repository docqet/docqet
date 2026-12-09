import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { CapabilityLevel } from "../../state";
import { DetailsPopover } from "../popovers/DetailsPopover";
import { MaturityDetails, SUBJECT_NAMES, fromCapabilities, type MaturitySubject } from "../popovers/MaturityDetails";
import { MATURITY_BANDS, clampMaturity, maturityBand } from "./maturity";
import { RingGlyph } from "./RingGlyph";
import { levelColor } from "../stability/stability";

export type MaturityRingProps = {
  /** What it earns, 0 to 100; anything outside is clamped, and fractions rounded. */
  progress: number;
  /** What its levels alone would give, for the popover, where it's known. */
  declared?: number | null;
  /** A Feature's maturity, from its Capabilities, or a project's, from its Features. */
  subject: MaturitySubject;
  /** How many Capabilities (a Feature) or Features (a project) it's worked out from. */
  count?: number;
  /** What it's the maturity of, for screen readers, e.g. a Feature's name in a list. */
  label?: string;
  /**
   * Diameter in px. 52 by default; 40 and up shows the percentage inside,
   * smaller (24 in a list row) shows it beside.
   */
  size?: number;
  /** Show "Maturity" and the count beside the ring, as at the top of a project's page. */
  labelled?: boolean;
  /**
   * What it's worked out from, for the popover's spread: each Capability's
   * level, null for a draft, or each Feature's band, null for one not started.
   */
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

const countLabel = (subject: MaturitySubject, count: number) =>
  fromCapabilities(subject) ? `${count} ${count === 1 ? "capability" : "capabilities"}` : `${count} ${count === 1 ? "feature" : "features"}`;

/*
 * A Feature's or a project's maturity, what it earns, always as a ring (see
 * RingGlyph), so it never looks like a stability mark, with a popover
 * (hover, focus, or tap) saying how mature it is, of what its levels
 * declare, and what that means.
 */
export function MaturityRing({
  progress,
  declared,
  subject,
  count,
  label,
  size = 52,
  labelled = false,
  spread,
  focusable = true,
  named = false,
  className,
}: MaturityRingProps) {
  const value = clampMaturity(progress);
  const band = maturityBand(value);
  const name = label ?? `${SUBJECT_NAMES[subject]} maturity`;
  const across = count === undefined ? "" : `, across ${countLabel(subject, count)}`;

  return (
    <DetailsPopover hoverOnly={!focusable} title={<MaturityDetails progress={value} declared={declared} subject={subject} count={count} spread={spread} />}>
      <Box
        component="span"
        role="img"
        aria-label={`${name}: ${value}%${across}, ${MATURITY_BANDS[band]}`}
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
                {countLabel(subject, count)}
              </Typography>
            )}
          </Box>
        ) : null}
      </Box>
    </DetailsPopover>
  );
}
