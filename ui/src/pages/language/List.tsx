// docqet:implements capability:language
import { useState } from "react";
import Box from "@mui/material/Box";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { Term } from "../../components/term/Term";
import { Excerpt } from "../../components/markdown/Markdown";
import type { Route } from "../../routes";
import { Empty, PageHeader, View } from "../../components/shell/layout";
import { type Concept, type DocqetState } from "../../state";
import { DocLink, FilterBox, Num, byName, matches, numSx, visuallyHiddenSx, wideOnlySx } from "../../components/indexParts";

/*
 * The product's language: what its words mean. One list of its concepts,
 * one line a row, with a box to narrow them by name. How many match is read
 * out as the box narrows them. Its rules have a page of their own.
 */
export default function LanguagePage({ state }: { state: DocqetState; route: Route }) {
  const [query, setQuery] = useState("");
  const matching = state.concepts.filter((c) => matches(query, c, c.description)).length;
  return (
    <View title="Language" wide>
      <PageHeader title="Language" lede="What do the words mean? The product's concepts: what each is, and how many capabilities use it." />
      <Box sx={{ mb: 2 }}>
        <FilterBox value={query} onChange={setQuery} placeholder="Filter concepts" />
        <Box role="status" aria-live="polite" sx={visuallyHiddenSx}>
          {query.trim() ? `${matching} ${matching === 1 ? "concept" : "concepts"} match` : ""}
        </Box>
      </Box>
      <Concepts state={state} query={query} />
    </View>
  );
}

/* A table of one line a row, its columns as wide as its headings say, what doesn't fit cut short. */
const onelineSx: SystemStyleObject<Theme> = {
  tableLayout: "fixed",
  "& td": { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
};

/* A count of capabilities: a phone leaves it out. */
const countSx: SystemStyleObject<Theme>[] = [numSx, { width: 110 }, wideOnlySx];

/* A name that fits its cell, cut short when it doesn't. */
const fitSx: SystemStyleObject<Theme> = { maxWidth: "100%" };

/* The concepts, A to Z: name, what it means, and how many capabilities use it. A phone shows just the names and counts. */
function Concepts({ state, query }: { state: DocqetState; query: string }) {
  if (!state.concepts.length) return <Empty>No concepts are written down yet.</Empty>;
  const shown = state.concepts.filter((c) => matches(query, c, c.description)).sort(byName);
  if (!shown.length) return <Empty>No concept matches “{query}”.</Empty>;
  return (
    <TableContainer>
      <Table sx={onelineSx}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: { sm: "28%" } }}>
              <Term id="concept" hoverOnly>
                Concept
              </Term>
            </TableCell>
            <TableCell sx={wideOnlySx}>What it means</TableCell>
            <TableCell align="right" sx={countSx}>
              <Term id="capability" hoverOnly>
                Capabilities
              </Term>
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {shown.map((c) => (
            <ConceptRow key={c.id} concept={c} />
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function ConceptRow({ concept }: { concept: Concept }) {
  return (
    <TableRow>
      <TableCell>
        <DocLink kind="concept" id={concept.id} name={concept.name} sx={fitSx} />
      </TableCell>
      <TableCell sx={[{ color: "text.secondary" }, wideOnlySx]}>
        <Excerpt text={concept.description} lines={1} />
      </TableCell>
      <TableCell align="right" sx={countSx}>
        <Num n={concept.capabilities.length} />
      </TableCell>
    </TableRow>
  );
}
