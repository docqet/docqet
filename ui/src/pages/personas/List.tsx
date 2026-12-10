// docqet:implements capability:view-personas
import { PersonaAvatar, PersonaTitleRole } from "../../components/Personas";
import { ReadinessMark, readinessLabel } from "../../components/Readiness";
import { docHref, type Route } from "../../routes";
import { find, type DocqetState, type Persona } from "../../state";
import { NameLink, Num } from "../../components/indexParts";
import { Listing, type ListColumn } from "../../components/list/Listing";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { StepsCell, byReadiness, leastReady, readinessFilter, readinessParts } from "../../components/list/cells";
import { STEPS_TAB } from "../../components/steps/Steps";
import { byName } from "../../components/indexParts";

/*
 * Who the software serves, and how ready it is for each of them: a table,
 * since it's read to compare them, least ready first, those with nothing
 * started before all. Each row has their readiness, the step that would
 * raise it most and how many capabilities they use. What readiness is
 * made of, maturity and exposure, is in its popover and on their page, not
 * in columns beside it. A phone leaves out how many capabilities they use.
 */
export default function PersonasPage({ state }: { state: DocqetState; route: Route }) {
  const personas = state.personas;
  const least = leastReady(personas, (p) => p.readiness);
  const notStarted = personas.filter((p) => p.readiness.percent === null).length;
  return (
    <ListPage
      title="Personas"
      lede="Who does it serve, and how ready is what each of them uses? Least ready first."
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
          name={least ? least.name : null}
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
        search={(p) => `${p.name} ${p.id} ${p.title ?? ""} ${p.role ?? ""} ${p.description}`}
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
        const note = p.title || p.role ? <PersonaTitleRole persona={p} /> : undefined;
        return <NameLink href={docHref("persona", p.id)} mark={<PersonaAvatar persona={p} size={28} />} name={p.name} note={note} />;
      },
    },
    {
      id: "readiness",
      head: "Readiness",
      term: "readiness",
      cell: (p) => <ReadinessMark readiness={p.readiness} of={{ kind: "persona", name: p.name, id: p.id }} from={`${p.name} uses`} />,
    },
    { id: "step", head: "Next step", term: "step", cell: (p) => <StepsCell readiness={p.readiness} href={docHref("persona", p.id, STEPS_TAB)} words /> },
    { id: "capabilities", head: "Capabilities", term: "capability", align: "right", wide: true, cell: (p) => <Num n={capabilitiesOf(p).length} /> },
  ];
}
