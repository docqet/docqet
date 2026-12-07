import Box from "@mui/material/Box";
import { LeftMark } from "../left/LeftMark";
import { type Gap, type RiskAcross } from "../../state";
import { RiskScore } from "./RiskScore";

/*
 * What's open, as a tile's figure: the gap mark and how many, the decision
 * mark and how many, the same marks every list uses, and under them the
 * highest risk among the gaps, worked out by whoever passes it. Inside a
 * link, so the risk's popover opens on hover only.
 */
export function LeftFigure({ gaps, decisions, risk, of }: { gaps: Gap[]; decisions: number; risk: RiskAcross<Gap>; of: string }) {
  if (!gaps.length && !decisions) return <span>Nothing open</span>;
  const count = { display: "inline-flex", alignItems: "center", gap: 0.75 };
  return (
    <Box component="span" sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
      <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1.75 }}>
        {gaps.length ? (
          <Box component="span" sx={count}>
            <LeftMark kind="product-gap" size={17} decorative />
            {gaps.length}
          </Box>
        ) : null}
        {decisions ? (
          <Box component="span" sx={count}>
            <LeftMark kind="decision" size={17} decorative />
            {decisions}
          </Box>
        ) : null}
      </Box>
      {gaps.length ? <RiskScore risk={risk} of={of} verdict inButton /> : null}
    </Box>
  );
}
