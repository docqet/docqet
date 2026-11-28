import Box from "@mui/material/Box";
import { ProblemIcon } from "./names";
import { ReadinessMark } from "./Readiness";
import { Crumb, levelsSx } from "./doc/DocPage";
import { docHref } from "../routes";
import type { Problem } from "../state";

/*
 * Problems as a line apiece: each one's name, linking to its page, then how
 * ready what solves it is, or that nothing does yet. `bare`, as in the map's
 * narrow peek, gives just the pie and the percentage, so the names keep the room.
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
            <ReadinessMark readiness={p.readiness} of={`Readiness of what solves “${p.name}”`} bare={bare} />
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
