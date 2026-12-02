// docqet:implements capability:view-personas
import { PersonaAvatar, personaNameAndRole } from "../../components/Personas";
import { ReadinessMark, readinessLabel } from "../../components/Readiness";
import { docHref, type Route } from "../../routes";
import { find, gapsById, type DocqetState, type Persona } from "../../state";
import { NameLink, Num } from "../../components/indexParts";
import { InitiativeTags } from "../../components/Initiatives";
import { Listing, type ListColumn } from "../../components/list/Listing";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { ExposureCell, OpenCell, byReadiness, leastReady, readinessFilter, readinessParts } from "../../components/list/cells";
import { byName } from "../../components/indexParts";

/*
 * Who the software serves, and how ready it is for each of them: a table,
 * since it's read to compare them, least ready first, those with nothing
 * started before all. Each row has their readiness, the exposure of what
 * serves them, the product gaps in it and how many capabilities serve them.
 * Technical gaps are left out: they're what only someone working on the
 * code would notice. A phone leaves out how many capabilities serve them.
 */
export default function PersonasPage({ state }: { state: DocqetState; route: Route }) {
  const personas = state.personas;
  const least = leastReady(personas, (p) => p.readiness);
  const notStarted = personas.filter((p) => p.readiness.percent === null).length;
  return (
    <ListPage
      title="Personas"
      lede="Who does it serve, and is it ready for them? Least ready first."
      cards={[
        <SpreadStat
          key="spread"
          label="Personas"
          term="persona"
          value={personas.length}
          parts={readinessParts(personas.map((p) => p.readiness))}
          none="No personas written down yet"
        />,
        <FirstStat
          key="first"
          label="Least ready for"
          term="readiness"
          name={least ? personaNameAndRole(least).name : null}
          note={least ? `Readiness ${readinessLabel(least.readiness)}` : undefined}
          href={least ? docHref("persona", least.id) : undefined}
          none={{ value: "Nothing started", note: "Nothing is started for anyone yet" }}
          quiet
        />,
        <CountStat
          key="count"
          label="Nothing started"
          n={notStarted}
          note={notStarted === 1 ? "Persona with nothing started for them" : "Personas with nothing started for them"}
          none="Every persona has something started"
          href={listHref(undefined, { readiness: "none" })}
        />,
      ]}
    >
      <Listing
        rows={personas}
        rowKey={(p) => p.id}
        href={(p) => docHref("persona", p.id)}
        of={{ one: "persona", many: "personas" }}
        term="persona"
        search={(p) => `${p.name} ${p.id} ${p.role ?? ""} ${p.description}`}
        filters={[readinessFilter((p: Persona) => p.readiness)]}
        orders={[
          { id: "readiness", name: "Least ready", note: "Least ready first.", sort: byReadiness((p: Persona) => p.readiness) },
          { id: "name", name: "Name", note: "By name.", sort: byName },
        ]}
        columns={columns(state)}
        empty="No personas are written down yet."
      />
    </ListPage>
  );
}

function columns(state: DocqetState): ListColumn<Persona>[] {
  const capabilitiesOf = (p: Persona) => p.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
  return [
    {
      id: "persona",
      head: "Persona",
      term: "persona",
      cell: (p) => {
        const { name, role } = personaNameAndRole(p);
        return (
          <NameLink
            href={docHref("persona", p.id)}
            mark={<PersonaAvatar persona={p} size={28} />}
            name={name}
            note={role}
            under={<InitiativeTags state={state} ids={p.initiatives} block />}
          />
        );
      },
    },
    {
      id: "readiness",
      head: "Readiness",
      term: "readiness",
      cell: (p) => <ReadinessMark readiness={p.readiness} of={`Readiness for ${personaNameAndRole(p).name}`} />,
    },
    {
      id: "exposure",
      head: "Exposure",
      term: "exposure",
      cell: (p) => (
        <ExposureCell exposure={p.exposure} risk={p.readiness.gaps} decisions={p.readiness.decisions} of={`what serves ${personaNameAndRole(p).name}`} />
      ),
    },
    {
      id: "gaps",
      head: "Product gaps",
      term: "product-gap",
      cell: (p) => <OpenCell gaps={gapsById(state, [...new Set(capabilitiesOf(p).flatMap((c) => c.gaps))]).length} kind="product-gap" />,
    },
    { id: "capabilities", head: "Capabilities", term: "capability", align: "right", wide: true, cell: (p) => <Num n={capabilitiesOf(p).length} /> },
  ];
}
