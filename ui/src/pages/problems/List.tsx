// docqet:implements capability:view-problems component:problems-page
import Box from "@mui/material/Box";
import { ProblemIcon } from "../../components/names";
import { ReadinessMark, readinessLabel } from "../../components/Readiness";
import { docHref, type Route } from "../../routes";
import { find, readyShare, type DocqetState, type Problem } from "../../state";
import { NameLink, Num, PersonaFaces, byName } from "../../components/indexParts";
import { Listing, type ListColumn } from "../../components/list/Listing";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { StepsCell, leastReady, readinessFilter, readinessParts } from "../../components/list/cells";
import { STEPS_TAB } from "../../components/steps/Steps";

/*
 * The problems the software means to solve: a table, read to compare how
 * ready the answer to each is. Those nothing addresses yet first, then those
 * with nothing started, then the least ready, with who has it, the step that
 * would raise its readiness most, and how many capabilities address it. It
 * says "addressed", never "solved", since what addresses a problem may be far
 * from ready, and readiness has no finish line. What readiness is made of is
 * in its popover and on the problem's page. A phone leaves out who has it
 * and how many capabilities address it.
 */
export default function ProblemsPage({ state }: { state: DocqetState; route: Route }) {
  const problems = state.problems;
  const addressed = problems.filter((p) => p.capabilities.length);
  const unaddressed = problems.length - addressed.length;
  const least = leastReady(addressed, (p) => p.readiness);
  return (
    <ListPage
      title="Problems"
      lede="Which problems does it answer, and how ready is the answer? Problems nothing addresses yet first, then the least ready."
      cards={[
        <SpreadStat
          key="spread"
          label="Problems"
          term="problem"
          value={problems.length}
          parts={[
            ...readinessParts(addressed.map((p) => p.readiness)),
            { key: "unaddressed", name: "unaddressed", n: unaddressed, color: "warning.main", href: listHref(undefined, { addressed: "no" }) },
          ]}
          none="No problems written down yet"
        />,
        <FirstStat
          key="first"
          label="Least ready"
          term="readiness"
          name={least?.name ?? null}
          note={least ? `Its answer is ${readinessLabel(least.readiness)}` : undefined}
          href={least ? docHref("problem", least.id) : undefined}
          none={{ value: "Nothing started", note: "Nothing addressing a problem is started yet" }}
          quiet
        />,
        <CountStat
          key="count"
          label="Unaddressed"
          n={unaddressed}
          note={unaddressed === 1 ? "Problem nothing addresses yet" : "Problems nothing addresses yet"}
          none="Something addresses every problem"
          href={listHref(undefined, { addressed: "no" })}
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
            id: "addressed",
            label: "Addressed",
            values: ["yes", "no"],
            name: (v) => (v === "yes" ? "Something addresses it" : "Nothing addresses it yet"),
            of: (p: Problem) => (p.capabilities.length ? "yes" : "no"),
          },
        ]}
        orders={[
          { id: "readiness", name: "Least ready", note: "Those nothing addresses yet first, then the least ready.", sort: byStanding },
          { id: "name", name: "Name", note: "By name.", sort: byName },
        ]}
        columns={columns(state)}
        empty="No problems are written down yet."
      />
    </ListPage>
  );
}

/* Those nothing addresses first, then those with nothing started, then the least ready, then by name. */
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
          <ReadinessMark readiness={p.readiness} of={`Readiness of the answer to “${p.name}”`} />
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
