// docqet:implements capability:view-personas
import Box from "@mui/material/Box";
import { PersonaAvatar } from "../../components/Personas";
import { ProblemRows } from "../../components/Problems";
import { find, type DocqetState, type Persona, type Problem } from "../../state";
import { type Route } from "../../routes";
import { Empty, Section, Stat, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocHeader, DocView, docGo, tabHref, type DocPageProps } from "../../components/doc/DocPage";
import { openAcross, StepsTab } from "../../components/doc/Open";
import { STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { CapabilityTable } from "../../components/doc/CapabilityTable";
import { Missing } from "../../components/doc/Missing";
import { DocBody, RelatedGroup, areasOfFeatures, relatedAreas, relatedConstraints, relatedFeatures, relatedInitiatives } from "../../components/doc/Related";
import { DragFigure, ExposureWhy, MaturityWhy, ReadinessFigure, ReadinessWhy, WHY_TAB, WhySection, whyHref } from "../../components/doc/Standing";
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

/* Problems least ready first: those with nothing started, then by readiness, lowest first, then by name. */
const leastReady = (problems: Problem[]) =>
  [...problems].sort((a, b) => (a.readiness.percent ?? -1) - (b.readiness.percent ?? -1) || a.name.localeCompare(b.name));

/*
 * A persona, laid out as every doc page is: under Personas, who they are
 * and the role they hold, how ready what serves them is, how many problems
 * they have and how many have nothing started, and what drags readiness
 * most. Beside its tabs, always in sight, the constraints their problems
 * must keep to, the areas and features that serve them, and the
 * initiatives whose work is for them. Its tabs: who they are; their
 * problems, least ready first; the capabilities serving them, in one list
 * across features, least ready first; its steps, with what's open that no
 * step covers (only what someone using it would notice); and why it stands
 * where it does. Everything on it counts only the capabilities that serve
 * them.
 */
export function PersonaPage({ persona, route, ...go }: DocPageProps & { persona: Persona }) {
  const { state } = go;
  const capabilities = persona.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
  const problems = leastReady(persona.problems.flatMap((id) => find(state.problems, id) ?? []));
  const features = persona.features.flatMap((id) => find(state.features, id) ?? []);
  const areas = areasOfFeatures(state, features);
  const bound = new Set(problems.flatMap((p) => p.constraints.map((c) => c.constraint)));
  const constraints = state.constraints.filter((c) => bound.has(c.id));
  const readiness = persona.readiness;
  const open = openAcross(state, capabilities, readiness, persona, false);
  const best = readiness.steps[0] ?? null;
  const name = persona.name;
  const notStarted = problems.filter((p) => p.readiness.percent === null).length;
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "problems", label: "Their problems", term: "problem" as const, count: problems.length },
    { id: "serves", label: "Capabilities serving them", term: "capability" as const, count: capabilities.length },
    { id: STEPS_TAB, label: "Steps", term: "step" as const, count: stepCount(readiness) || undefined },
    WHY_TAB,
  ];
  const landing = landingTab(tabs, aboutIsEmpty("persona", persona, go));
  const tab = currentTab(route, tabs, landing);
  const onWhy = tab === WHY_TAB.id;
  return (
    <DocView title={name} route={route}>
      <DocHeader
        state={state}
        kind="persona"
        doc={persona}
        kindNote={kindNoteOf(persona)}
        title={
          <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1.75 }}>
            <PersonaAvatar persona={persona} size={44} />
            {name}
          </Box>
        }
        trail={<Trail state={state} route={route} />}
        stats={
          <>
            <ReadinessFigure readiness={readiness} of={`Readiness for ${name}`} href={whyHref(onWhy, "readiness")} />
            <Stat
              label="Their problems"
              term="problem"
              value={problems.length}
              note={!problems.length ? "No problem names them yet" : notStarted ? `${notStarted} not started` : "Something started on each"}
              href={tabHref("problems")}
            />
            <DragFigure readiness={readiness} exposure={persona.exposure} whyHref={whyHref(onWhy, "exposure")} />
          </>
        }
      />
      <DocBody
        related={
          <>
            <RelatedGroup label="Bound by" term="constraint" items={relatedConstraints(constraints)} />
            <RelatedGroup label="Served in" term="area" items={relatedAreas(areas)} />
            <RelatedGroup label="Served by" term="feature" items={relatedFeatures(features)} />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, persona.initiatives)} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === ABOUT_TAB.id ? (
          <About {...go} kind="persona" doc={persona} />
        ) : tab === "problems" ? (
          <Section title="Their problems" term="problem" note="What goes wrong for them today, least ready first, and how ready what solves each is.">
            {problems.length ? <ProblemRows problems={problems} /> : <Empty>No problem names them yet.</Empty>}
          </Section>
        ) : tab === "serves" ? (
          <Section title="Capabilities serving them" term="capability" note="Every capability that serves them, in whichever feature, least ready first.">
            {capabilities.length ? <CapabilityTable state={state} capabilities={capabilities} features /> : <Empty>Nothing serves them yet.</Empty>}
          </Section>
        ) : tab === STEPS_TAB ? (
          <StepsTab
            {...go}
            readiness={readiness}
            forRef={`persona:${persona.id}`}
            open={open}
            here={persona}
            nothing="Nothing open for them: no open decisions or product gaps are written down in what serves them."
          />
        ) : (
          <WhySection>
            <ReadinessWhy readiness={readiness} best={best} />
            <MaturityWhy
              capabilities={capabilities}
              note="Each started capability that serves them scores by its level, and counts by its weight, so what's stable counts most."
            />
            <ExposureWhy readiness={readiness} exposure={persona.exposure} />
          </WhySection>
        )}
      </DocBody>
    </DocView>
  );
}
