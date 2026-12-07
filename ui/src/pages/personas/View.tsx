// docqet:implements capability:view-personas
import { PersonaAvatar } from "../../components/Personas";
import { PROBLEM_FILTERS, PROBLEM_ORDERS, problemColumns, problemText } from "../../components/Problems";
import { find, type DocqetState, type Persona } from "../../state";
import { docHref, type Route } from "../../routes";
import { Section, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocHeader, DocView, docGo, tabHref, type DocPageProps } from "../../components/doc/DocPage";
import { DECISIONS_TAB, DecisionsTab, GAPS_TAB, GapsTab, openAcross, openTabs, StepsTab } from "../../components/doc/Open";
import { STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { CapabilityList } from "../../components/doc/CapabilityList";
import { Listing } from "../../components/list/Listing";
import { Missing } from "../../components/doc/Missing";
import { DocBody, RelatedGroup, areasOfFeatures, relatedAreas, relatedConstraints, relatedFeatures, relatedInitiatives } from "../../components/doc/Related";
import { DragFigure, EXPOSURE_TAB, ExposureTab, NextStepFigure, ReadinessFigure } from "../../components/doc/Standing";
import { Trail } from "../../components/doc/Trail";

/* A persona's page, or what shows when it isn't in the projects showing. */
export default function PersonaView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const persona = find(state.personas, id);
  if (!persona) return <Missing kind="persona" id={id} />;
  return <PersonaPage persona={persona} route={route} {...docGo(state)} />;
}

/*
 * What a persona's header says they are, beside "Persona": their job title
 * and their role in the software, or just the title when one says what the
 * other does, as "Software engineer" and "Engineer" do.
 */
function kindNoteOf(persona: Persona): string | null {
  const { title, role } = persona;
  if (title && role) {
    const [t, r] = [title.toLowerCase(), role.toLowerCase()];
    return t.includes(r) || r.includes(t) ? title : `${title} · ${role}`;
  }
  return title || role || null;
}

/*
 * A persona, laid out as every doc page is: under Personas, who they are
 * and the role they hold, how ready what serves them is, what drags that
 * most, and the step that would raise it most, as on every page with a
 * readiness. Beside its tabs, always in sight, the constraints their problems
 * must keep to, the areas and features that serve them, and the
 * initiatives whose work is for them. Its tabs: who they are; their
 * problems, as on the Problems page; the capabilities serving them, as on
 * the Features page, least ready first or under each feature; its steps;
 * its gaps and decisions,
 * each when it has any (only what someone using it would notice); and last
 * its exposure. Everything on it counts only the capabilities that serve
 * them.
 */
export function PersonaPage({ persona, route, ...go }: DocPageProps & { persona: Persona }) {
  const { state } = go;
  const capabilities = persona.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
  const problems = persona.problems.flatMap((id) => find(state.problems, id) ?? []);
  const features = persona.features.flatMap((id) => find(state.features, id) ?? []);
  const areas = areasOfFeatures(state, features);
  const bound = new Set(problems.flatMap((p) => p.constraints.map((c) => c.constraint)));
  const constraints = state.constraints.filter((c) => bound.has(c.id));
  const readiness = persona.readiness;
  const open = openAcross(state, capabilities, readiness, persona, false);
  const name = persona.name;
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "problems", label: "Problems", term: "problem" as const, count: problems.length },
    { id: "capabilities", label: "Capabilities", term: "capability" as const, count: capabilities.length },
    { id: STEPS_TAB, label: "Steps", term: "step" as const, count: stepCount(readiness) || undefined },
    ...openTabs(open),
    EXPOSURE_TAB,
  ];
  const landing = landingTab(tabs, aboutIsEmpty("persona", persona, go));
  const tab = currentTab(route, tabs, landing);
  return (
    <DocView title={name} route={route}>
      <DocHeader
        state={state}
        kind="persona"
        doc={persona}
        kindNote={kindNoteOf(persona)}
        icon={<PersonaAvatar persona={persona} size={44} />}
        trail={<Trail state={state} route={route} />}
        stats={
          <>
            <ReadinessFigure readiness={readiness} of={`Readiness for ${name}`} href={tabHref(STEPS_TAB)} />
            <DragFigure readiness={readiness} exposure={persona.exposure} href={tabHref(EXPOSURE_TAB.id)} />
            <NextStepFigure readiness={readiness} start={readiness.notStarted[0]?.name} />
          </>
        }
      />
      <DocBody
        here={{ state, kind: "persona", id: persona.id }}
        related={
          <>
            <RelatedGroup through label="Bound by" term="constraint" items={relatedConstraints(constraints)} />
            <RelatedGroup through label="Served in" term="area" items={relatedAreas(areas)} />
            <RelatedGroup through label="Served by" term="feature" items={relatedFeatures(features)} />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, persona.initiatives)} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === ABOUT_TAB.id ? (
          <About {...go} kind="persona" doc={persona} />
        ) : tab === "problems" ? (
          <Section title="Problems" term="problem" note="What goes wrong for them today, and how ready the answer to each is.">
            <Listing
              rows={problems}
              rowKey={(p) => p.id}
              href={(p) => docHref("problem", p.id)}
              of={{ one: "problem", many: "problems" }}
              title={null}
              search={problemText}
              filters={PROBLEM_FILTERS}
              orders={PROBLEM_ORDERS}
              columns={problemColumns(state)}
              empty="No problem names them yet."
            />
          </Section>
        ) : tab === "capabilities" ? (
          <Section title="Capabilities" term="capability" note="Every capability that serves them, in whichever feature.">
            <CapabilityList state={state} capabilities={capabilities} empty="Nothing serves them yet." />
          </Section>
        ) : tab === STEPS_TAB ? (
          <StepsTab state={state} readiness={readiness} forRef={`persona:${persona.id}`} here={persona} />
        ) : tab === GAPS_TAB ? (
          <GapsTab state={state} open={open} />
        ) : tab === DECISIONS_TAB ? (
          <DecisionsTab state={state} open={open} />
        ) : (
          <ExposureTab state={state} readiness={readiness} exposure={persona.exposure} here={persona} />
        )}
      </DocBody>
    </DocView>
  );
}
