import Box from "@mui/material/Box";
import { STABILITY_LEVEL_IDS, stabilityStep, type StabilityMarkLevel } from "./stability";

/*
 * The Track: four cells, one per level from Prototype to GA, lit up to
 * `level` in the current text color, or none for Draft, so whatever sets the
 * level's color sets the Track's. The same size everywhere, in whole pixels: 4px cells, 2px apart.
 * Sized in em, cells came out a fraction of a pixel and rounded to 4 or 5 by where they fell, so marks
 * side by side differed. Decorative: the mark around it carries the name.
 */
export function StabilityTrack({ level }: { level: StabilityMarkLevel }) {
  const step = stabilityStep(level);
  return (
    <Box component="span" aria-hidden sx={{ display: "inline-flex", flex: "none", gap: "2px", verticalAlign: "middle" }}>
      {STABILITY_LEVEL_IDS.map((id, index) => (
        <Box
          key={id}
          component="span"
          sx={{
            width: "4px",
            height: "4px",
            borderRadius: "1px",
            bgcolor: index < step ? "currentColor" : "divider",
          }}
        />
      ))}
    </Box>
  );
}
