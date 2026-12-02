import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { Excerpt } from "../markdown/Markdown";
import { Term } from "../term/Term";
import { StepsFigure, STEPS_TAB, bestStep } from "../steps/Steps";
import { find, type Capability, type DocqetState } from "../../state";
import { docHref } from "../../routes";
import { Empty } from "../shell/layout";
import { LevelName, faintSx } from "./DocPage";
import { ReadinessMark } from "../Readiness";
import { Avatars } from "./DocPage";

/* A table on a doc page, in a card of its own that scrolls sideways inside itself when it's wider than the page. Its last row is unruled, as the card closes it. */
export const tableCardSx: SystemStyleObject<Theme> = {
  overflowX: "auto",
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  borderRadius: "10px",
  "& .MuiTableBody-root > .MuiTableRow-root:last-of-type > .MuiTableCell-root": { borderBottom: 0 },
};

/* A line under a cell's name, such as what a capability does. */
export const cellSubSx: SystemStyleObject<Theme> = { display: "block", mt: "2px", fontSize: 12.5, fontWeight: 400, color: "text.secondary" };

/* A secondary column, left out on a phone. */
export const wideOnly: SystemStyleObject<Theme> = { display: { xs: "none", sm: "table-cell" } };

/* Least ready first: those not started, then by readiness, lowest first, then by name. */
export const leastReadyFirst = (capabilities: Capability[]) =>
  [...capabilities].sort((a, b) => (a.readiness.percent ?? -1) - (b.readiness.percent ?? -1) || a.name.localeCompare(b.name));

/*
 * Capabilities as a table: each one's name, opening its page, its level, how
 * ready it is, its steps, what would make it more ready, opening that tab of
 * its page, and who it serves. On a phone, who it serves is left out. With
 * `features`, each names its feature, for a list that spans several, least
 * ready first. With `column`, each also has a column of its own after its
 * name and feature, such as how it stands on the rule whose page it's on.
 */
export function CapabilityTable({
  state,
  capabilities: given,
  compact = false,
  features = false,
  column,
}: {
  state: DocqetState;
  capabilities: Capability[];
  /* Just each one's level, name and steps, for where it stands. */
  compact?: boolean;
  features?: boolean;
  column?: { title: ReactNode; cell: (c: Capability) => ReactNode };
}) {
  if (!given.length) return <Empty>None yet.</Empty>;
  const capabilities = features ? leastReadyFirst(given) : given;
  /* Past its name, a row keeps each figure on one line. */
  const rest: SystemStyleObject<Theme> = { whiteSpace: "nowrap" };
  return (
    <TableContainer sx={tableCardSx}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>
              <Term id="capability" hoverOnly>
                Capability
              </Term>
            </TableCell>
            {features ? (
              <TableCell sx={wideOnly}>
                <Term id="feature" hoverOnly>
                  Feature
                </Term>
              </TableCell>
            ) : null}
            {column ? <TableCell>{column.title}</TableCell> : null}
            <TableCell>Level</TableCell>
            <TableCell>
              <Term id="readiness" hoverOnly>
                Readiness
              </Term>
            </TableCell>
            <TableCell>
              <Term id="step" hoverOnly>
                Steps
              </Term>
            </TableCell>
            {compact ? null : (
              <TableCell sx={wideOnly}>
                <Term id="persona" hoverOnly>
                  Serves
                </Term>
              </TableCell>
            )}
          </TableRow>
        </TableHead>
        <TableBody>
          {capabilities.map((c) => {
            return (
              <TableRow key={c.id}>
                <TableCell sx={{ minWidth: { xs: 120, sm: 240 } }}>
                  <a href={docHref("capability", c.id)}>{c.name}</a>
                  {compact ? null : (
                    <Box component="span" sx={cellSubSx}>
                      <Excerpt text={c.description} lines={1} />
                    </Box>
                  )}
                </TableCell>
                {features ? (
                  <TableCell sx={[rest, wideOnly]}>
                    {c.feature ? (
                      <a href={docHref("feature", c.feature)}>{find(state.features, c.feature)?.name ?? c.feature}</a>
                    ) : (
                      <Box sx={faintSx}>None</Box>
                    )}
                  </TableCell>
                ) : null}
                {column ? <TableCell sx={{ minWidth: 150 }}>{column.cell(c)}</TableCell> : null}
                <TableCell sx={rest}>
                  <LevelName level={c.stability} name={c.name} />
                </TableCell>
                <TableCell sx={rest}>
                  {c.readiness.percent === null ? <Box sx={faintSx}>Not started</Box> : <ReadinessMark readiness={c.readiness} of={`${c.name}'s readiness`} />}
                </TableCell>
                {/* Its steps read as the row's text, not as its name. */}
                <TableCell sx={{ ...rest, "& a": { fontWeight: 400, textDecoration: "none" } }}>
                  {bestStep(c.readiness) ? (
                    <a href={docHref("capability", c.id, STEPS_TAB)}>
                      <StepsFigure readiness={c.readiness} />
                    </a>
                  ) : (
                    <StepsFigure readiness={c.readiness} />
                  )}
                </TableCell>
                {compact ? null : (
                  <TableCell sx={[rest, wideOnly]}>
                    <Avatars personas={c.personas.flatMap((id) => find(state.personas, id) ?? [])} />
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
