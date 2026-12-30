// docqet:implements capability:see-what-is-for-no-problem
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import { find, type Capability, type DocqetState } from "../../state";
import type { ListFilter } from "../list/controls";

/*
 * What a feature or capability that solves no problem says about itself.
 * Nothing tells a part nobody needs apart from one whose problem nobody wrote
 * down, so it's never called unneeded: the note offers both ways out.
 */
export const FOR_NO_PROBLEM = "For no problem";
const WHY = "Nothing says who it's for. Write down the problem it solves, or consider taking it out.";

/* The note beside a doc's name, with what to do about it on hover. */
export function ForNoProblemNote() {
  return (
    <Tooltip title={WHY}>
      <Box component="span" tabIndex={0} sx={{ color: "warning.main", cursor: "help" }}>
        {FOR_NO_PROBLEM}
      </Box>
    </Tooltip>
  );
}

/*
 * Whether a capability solves no problem: its feature's claims leave it out,
 * or it's in none. One a claim names beside a draft, which will solve the
 * problem instead, is still for that problem.
 */
export function forNoProblem(state: DocqetState, c: Capability): boolean {
  const feature = c.feature ? find(state.features, c.feature) : undefined;
  return c.solves.length === 0 && !feature?.solves.some((claim) => claim.through.includes(c.id));
}

/* Filtering by whether a capability solves some problem or none. */
export const problemFilter = (state: DocqetState): ListFilter<Capability> => ({
  id: "problem",
  label: "Problem",
  values: ["some", "none"],
  name: (v) => (v === "none" ? "None" : "Some"),
  of: (c) => (forNoProblem(state, c) ? "none" : "some"),
});
