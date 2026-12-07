// docqet:implements capability:see-what-is-for-no-problem
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import type { Capability } from "../../state";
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

/* Whether a capability solves no problem: its feature's claims leave it out, or it's in none. */
export function forNoProblem(c: Capability): boolean {
  return c.solves.length === 0;
}

/* Filtering by whether a capability solves some problem or none. */
export const problemFilter: ListFilter<Capability> = {
  id: "problem",
  label: "Problem",
  values: ["some", "none"],
  name: (v) => (v === "none" ? "None" : "Some"),
  of: (c) => (forNoProblem(c) ? "none" : "some"),
};
