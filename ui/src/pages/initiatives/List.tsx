// docqet:implements capability:narrow-to-an-initiative
import { ReadinessMark, readinessLabel } from "../../components/Readiness";
import { docHref, type Route } from "../../routes";
import { InitiativeIcon } from "../../components/shell/Scope";
import { capabilitiesById, find, gapsById, initiativesShowing, type DocqetState, type Initiative } from "../../state";
import { NameLink, Num, byName } from "../../components/indexParts";
import { Listing, type ListColumn } from "../../components/list/Listing";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { ExposureCell, OpenCell, byReadiness, leastReady, readinessFilter, readinessParts } from "../../components/list/cells";

/*
 * The bodies of work, such as the MVP, and how ready each is: a table, read
 * to compare them, least ready first, with the exposure and product gaps of
 * its capabilities, and how many capabilities and personas are in it. Like
 * every page, it shows only what the scope leaves: through an initiative or
 * area, the initiatives with something in it. A phone leaves out the counts.
 */
export default function InitiativesPage({ state }: { state: DocqetState; route: Route }) {
  const initiatives = initiativesShowing(state);
  const scoped = initiatives.length < state.initiatives.length;
  const least = leastReady(initiatives, (i) => i.readiness);
  const notStarted = initiatives.filter((i) => i.readiness.percent === null).length;
  return (
    <ListPage
      title="Initiatives"
      lede="Bodies of work, such as the MVP, and how ready each is. Least ready first. The scope at the top looks through any one of them on every page."
      cards={[
        <SpreadStat
          key="spread"
          label="Initiatives"
          term="initiative"
          value={initiatives.length}
          parts={readinessParts(initiatives.map((i) => i.readiness))}
          none={scoped ? "None has anything in what's showing" : "No initiatives written down yet"}
        />,
        <FirstStat
          key="first"
          label="Least ready"
          term="readiness"
          name={least?.name ?? null}
          note={least ? `Readiness ${readinessLabel(least.readiness)}` : undefined}
          href={least ? docHref("initiative", least.id) : undefined}
          none={{ value: "Nothing started", note: "Nothing in an initiative is started yet" }}
          quiet
        />,
        <CountStat
          key="count"
          label="Nothing started"
          n={notStarted}
          note={notStarted === 1 ? "Initiative with nothing in it started" : "Initiatives with nothing in them started"}
          none="Every initiative has something started"
          href={listHref(undefined, { readiness: "none" })}
        />,
      ]}
    >
      <Listing
        rows={initiatives}
        rowKey={(i) => i.id}
        href={(i) => docHref("initiative", i.id)}
        of={{ one: "initiative", many: "initiatives" }}
        term="initiative"
        search={(i) => `${i.name} ${i.id} ${i.description}`}
        filters={[readinessFilter((i: Initiative) => i.readiness)]}
        orders={[
          { id: "readiness", name: "Least ready", note: "Least ready first.", sort: byReadiness((i: Initiative) => i.readiness) },
          { id: "name", name: "Name", note: "By name.", sort: byName },
        ]}
        columns={columns(state)}
        empty={scoped ? "No initiative has anything in what's showing." : "No initiatives are written down yet."}
      />
    </ListPage>
  );
}

function columns(state: DocqetState): ListColumn<Initiative>[] {
  return [
    {
      id: "initiative",
      head: "Initiative",
      term: "initiative",
      cell: (i) => <NameLink href={docHref("initiative", i.id)} mark={<InitiativeIcon size={20} />} name={i.name} note={i.description} />,
    },
    { id: "readiness", head: "Readiness", term: "readiness", cell: (i) => <ReadinessMark readiness={i.readiness} of={`Readiness of ${i.name}`} /> },
    {
      id: "exposure",
      head: "Exposure",
      term: "exposure",
      cell: (i) => <ExposureCell exposure={i.exposure} risk={i.readiness.gaps} decisions={i.readiness.decisions} of={i.name} />,
    },
    {
      id: "gaps",
      head: "Product gaps",
      term: "product-gap",
      cell: (i) => <OpenCell gaps={gapsById(state, [...new Set(capabilitiesById(state, i.capabilities).flatMap((c) => c.gaps))]).length} kind="product-gap" />,
    },
    {
      id: "capabilities",
      head: "Capabilities",
      term: "capability",
      align: "right",
      wide: true,
      cell: (i) => <Num n={capabilitiesById(state, i.capabilities).length} />,
    },
    {
      id: "personas",
      head: "Personas",
      term: "persona",
      align: "right",
      wide: true,
      cell: (i) => <Num n={i.personas.filter((id) => find(state.personas, id)).length} />,
    },
  ];
}
