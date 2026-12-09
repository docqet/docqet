import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import { tagSx } from "../Fields";
import type { RuleKind } from "../../state";

/*
 * A rule's kind as a small tag, such as Formula, with what that kind of rule
 * says on hover. A rule whose kind isn't one there is shows nothing: its
 * finding says so.
 */
export function RuleKindChip({ kind }: { kind: RuleKind | null }) {
  if (!kind) return null;
  return (
    <Tooltip title={kind.description}>
      <Box component="span" tabIndex={0} sx={[tagSx, { display: "inline-block" }]}>
        {kind.name}
      </Box>
    </Tooltip>
  );
}
