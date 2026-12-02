// docqet:implements capability:view-problems component:problems-page
import Box from "@mui/material/Box";
import { ProblemIcon } from "../../components/names";
import { ReadinessMark, readinessLabel } from "../../components/Readiness";
import { docHref, type Route } from "../../routes";
import { capabilitiesById, find, gapsById, readyShare, type DocqetState, type Problem } from "../../state";
import { NameLink, Num, PersonaFaces, byName } from "../../components/indexParts";
import { Listing, type ListColumn } from "../../components/list/Listing";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { ExposureCell, OpenCell, leastReady, readinessFilter, readinessParts } from "../../components/list/cells";

/*
 * The problems the software means to solve: a table, read to compare how
 * ready what solves each is. Those nothing solves yet first, then those with
 * nothing started, then the least ready, with who has it, the exposure and
 * product gaps of what solves it, and how many capabilities do. Technical
 * gaps are left out, as on the personas page. A phone leaves out who has it
 * and how many capabilities solve it.
 */
export default function ProblemsPage({ state }: { state: DocqetState; route: Route }) {
  const problems = state.problems;
  const solved = problems.filter((p) => p.capabilities.length);
  const unsolved = problems.length - solved.length;
  const least = leastReady(solved, (p) => p.readiness);
  return (
    <ListPage
      title="Problems"
      lede="Why does it exist, and is what solves each problem ready? Problems nothing solves yet first, then the least ready."
      cards={[
        <SpreadStat
          key="spread"
          label="Problems"
          term="problem"
          value={problems.length}
          parts={[
            ...readinessParts(solved.map((p) => p.readiness)),
            { key: "unsolved", name: "unsolved", n: unsolved, color: "warning.main", href: listHref(undefined, { solved: "no" }) },
          ]}
          none="No problems written down yet"
        />,
        <FirstStat
          key="first"
          label="Least ready"
          term="readiness"
          name={least?.name ?? null}
          note={least ? `What solves it is ${readinessLabel(least.readiness)}` : undefined}
          href={least ? docHref("problem", least.id) : undefined}
          none={{ value: "Nothing started", note: "Nothing solving a problem is started yet" }}
          quiet
        />,
        <CountStat
          key="count"
          label="Unsolved"
          n={unsolved}
          note={unsolved === 1 ? "Problem no capability solves yet" : "Problems no capability solves yet"}
          none="A capability solves every problem"
          href={listHref(undefined, { solved: "no" })}
        />,
      ]}
    >
      <Listing
        rows={problems}
        rowKey={(p) => p.id}
        href={(p) => docHref("problem", p.id)}
        of={{ one: "problem", many: "problems" }}
        term="problem"
        search={(p) => `${p.name} ${p.id} ${p.description}`}
        filters={[
          readinessFilter((p: Problem) => p.readiness),
          {
            id: "solved",
            label: "Solved",
            values: ["yes", "no"],
            name: (v) => (v === "yes" ? "Something solves it" : "Nothing solves it yet"),
            of: (p: Problem) => (p.capabilities.length ? "yes" : "no"),
          },
        ]}
        orders={[
          { id: "readiness", name: "Least ready", note: "Those nothing solves yet first, then the least ready.", sort: byStanding },
          { id: "name", name: "Name", note: "By name.", sort: byName },
        ]}
        columns={columns(state)}
        empty="No problems are written down yet."
      />
    </ListPage>
  );
}

/* Those nothing solves first, then those with nothing started, then the least ready, then by name. */
const standing = (p: Problem) => (p.capabilities.length ? (readyShare(p.readiness) ?? -1) : -2);
const byStanding = (a: Problem, b: Problem) => standing(a) - standing(b) || a.name.localeCompare(b.name);

function columns(state: DocqetState): ListColumn<Problem>[] {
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
          <ReadinessMark readiness={p.readiness} of={`Readiness of what solves “${p.name}”`} />
        ) : (
          <Box component="span" sx={{ color: "text.secondary", fontWeight: 500 }}>
            Nothing solves it yet
          </Box>
        ),
    },
    {
      id: "exposure",
      head: "Exposure",
      term: "exposure",
      cell: (p) => <ExposureCell exposure={p.exposure} risk={p.readiness.gaps} decisions={p.readiness.decisions} of="what solves it" />,
    },
    {
      id: "gaps",
      head: "Product gaps",
      term: "product-gap",
      cell: (p) => <OpenCell gaps={gapsById(state, [...new Set(capabilitiesById(state, p.capabilities).flatMap((c) => c.gaps))]).length} kind="product-gap" />,
    },
    { id: "solving", head: "Solving it", term: "capability", align: "right", wide: true, cell: (p) => <Num n={p.capabilities.length} /> },
  ];
}
