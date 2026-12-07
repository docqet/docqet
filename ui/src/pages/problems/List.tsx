// docqet:implements capability:view-problems component:problems-page
import { readinessLabel } from "../../components/Readiness";
import { PROBLEM_FILTERS, PROBLEM_ORDERS, problemColumns, problemText } from "../../components/Problems";
import { docHref, type Route } from "../../routes";
import { type DocqetState } from "../../state";
import { Listing } from "../../components/list/Listing";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { leastReady, readinessParts } from "../../components/list/cells";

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
        search={problemText}
        filters={PROBLEM_FILTERS}
        orders={PROBLEM_ORDERS}
        columns={problemColumns(state)}
        empty="No problems are written down yet."
      />
    </ListPage>
  );
}
