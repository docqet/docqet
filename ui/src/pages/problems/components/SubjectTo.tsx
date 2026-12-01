// docqet:implements capability:problems
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { ConstraintIcon } from "../../../components/names";
import { type RelatedItem } from "../../../components/doc/Related";
import { docHref } from "../../../routes";
import { find, type DocqetState, type Problem } from "../../../state";

/*
 * The constraints a problem is subject to, its own and those that apply to
 * its whole project or product, as the rail lists them, each with a mark
 * saying whether anything solving it says it keeps to it. One nothing
 * solving it respects is marked as a warning: the solution may break it
 * without anyone having said otherwise. The mark's tooltip says which.
 */
export const relatedSubjectTo = (state: DocqetState, problem: Problem): RelatedItem[] =>
  problem.constraints.map(({ constraint, broad, respectedBy, unaddressed }) => ({
    key: constraint,
    href: docHref("constraint", constraint),
    icon: <ConstraintIcon size={15} />,
    name: find(state.constraints, constraint)?.name ?? constraint,
    after: <KeptMark said={keptText(broad, respectedBy, unaddressed)} unaddressed={unaddressed} />,
  }));

/* Whether what solves a problem keeps to one of its constraints, in a few words. */
function keptText(broad: boolean, respectedBy: string[], unaddressed: boolean) {
  if (unaddressed) return broad ? "Applies to everything, and nothing respects it yet" : "Nothing solving it respects it yet";
  if (respectedBy.length) return `Respected by ${respectedBy.length === 1 ? respectedBy[0] : `${respectedBy.length} parts of its solution`}`;
  return "Applies to everything, and is respected elsewhere";
}

/* A constraint's mark in the rail: a faint check when something keeps to it, a warning when nothing does, saying which on hover. */
function KeptMark({ said, unaddressed }: { said: string; unaddressed: boolean }) {
  return (
    <Tooltip title={said}>
      <Box
        component="span"
        role="img"
        aria-label={said}
        sx={{ display: "inline-flex", flex: "none", color: unaddressed ? "warning.main" : "text.disabled", "& svg": { fontSize: "15px !important" } }}
      >
        {unaddressed ? <WarningAmberRoundedIcon /> : <CheckRoundedIcon />}
      </Box>
    </Tooltip>
  );
}
