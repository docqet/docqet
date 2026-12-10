import Box from "@mui/material/Box";
import { ProblemIcon } from "./names";
import { ReadinessMark } from "./Readiness";
import { Crumb, levelsSx } from "./doc/DocPage";
import { NameLink, Num, PersonaFaces, byName } from "./indexParts";
import type { ListColumn, ListFilter, ListGroup, ListOrder } from "./list/Listing";
import { StepsCell, readinessFilter } from "./list/cells";
import { STEPS_TAB } from "./steps/Steps";
import { docHref } from "../routes";
import { find, readyShare, type DocqetState, type Problem } from "../state";

/*
 * Problems as a table, the same on the Problems page and on a doc page's
 * tab: each one's name, who has it, how ready the answer to it is, the step
 * that would raise that most, and how many capabilities address it. It
 * says "addressed", never "solved", since what addresses a problem may be
 * far from ready. A phone leaves out who has it and how many address it.
 */
export function problemColumns(state: DocqetState): ListColumn<Problem>[] {
  return [
    {
      id: "problem",
      head: "Problem",
      term: "problem",
      cell: (p) => <NameLink href={docHref("problem", p.id)} mark={<ProblemIcon size={20} />} name={p.name} wrap />,
    },
    {
      id: "who",
      head: "Who has it",
      term: "persona",
      wide: true,
      cell: (p) => <PersonaFaces personas={p.personas.flatMap((id) => find(state.personas, id) ?? [])} />,
    },
    {
      id: "readiness",
      head: "Readiness",
      term: "readiness",
      cell: (p) =>
        p.capabilities.length ? (
          <ReadinessMark readiness={p.readiness} of={{ kind: "problem", name: p.name, id: p.id }} from="that solve it, whoever uses them" />
        ) : (
          <Box component="span" sx={{ color: "text.secondary", fontWeight: 500 }}>
            Unaddressed
          </Box>
        ),
    },
    {
      id: "step",
      head: "Next step",
      term: "step",
      cell: (p) => (p.capabilities.length ? <StepsCell readiness={p.readiness} href={docHref("problem", p.id, STEPS_TAB)} words /> : null),
    },
    { id: "addressing", head: "Addressing it", term: "capability", align: "right", wide: true, cell: (p) => <Num n={p.capabilities.length} /> },
  ];
}

/* What a search of problems matches. */
export const problemText = (p: Problem) => `${p.name} ${p.id} ${p.description}`;

/* Filtering problems by their answer's readiness, and by whether anything addresses them. */
export const PROBLEM_FILTERS: ListFilter<Problem>[] = [
  readinessFilter((p: Problem) => p.readiness),
  {
    id: "addressed",
    label: "Addressed",
    values: ["yes", "no"],
    name: (v) => (v === "yes" ? "Something addresses it" : "Nothing addresses it yet"),
    of: (p: Problem) => (p.capabilities.length ? "yes" : "no"),
  },
];

/* Those nothing addresses first, then those with nothing started, then the least ready, then by name. */
const standing = (p: Problem) => (p.capabilities.length ? (readyShare(p.readiness) ?? -1) : -2);
const byStanding = (a: Problem, b: Problem) => standing(a) - standing(b) || a.name.localeCompare(b.name);

/* Ordering problems least ready first, or by name. */
export const PROBLEM_ORDERS: ListOrder<Problem, ListGroup<Problem>>[] = [
  { id: "readiness", name: "Least ready", note: "Those nothing addresses yet first, then the least ready.", sort: byStanding },
  { id: "name", name: "Name", note: "By name.", sort: byName },
];

/*
 * Problems as a line apiece, for a peek, where there's no room for a table:
 * each one's name, linking to its page, then how ready what solves it is,
 * or that nothing does yet. `bare`, as in the map's narrow peek, gives just
 * the pie and the percentage, so the names keep the room.
 */
export function ProblemRows({ problems, bare = false }: { problems: Problem[]; bare?: boolean }) {
  return (
    <Box component="ul" sx={[levelsSx, bare ? { "& > li": { py: 0.75, fontSize: 13 } } : null]}>
      {problems.map((p) => (
        <li key={p.id}>
          <Crumb href={docHref("problem", p.id)} icon={<ProblemIcon />}>
            {p.name}
          </Crumb>
          {p.capabilities.length ? (
            <ReadinessMark readiness={p.readiness} of={{ kind: "problem", name: p.name, id: p.id }} from="that solve it, whoever uses them" bare={bare} />
          ) : (
            <Box component="span" sx={{ color: "text.secondary", fontWeight: 500 }}>
              Nothing solves it yet
            </Box>
          )}
        </li>
      ))}
    </Box>
  );
}
