// docqet:implements capability:personas
import Box from "@mui/material/Box";
import { Term } from "../../components/term/Term";
import { NAMES } from "../../components/names";
import { PersonaAvatar, personaNameAndRole } from "../../components/Personas";
import { ProblemRows } from "../../components/Problems";
import { find, type DocqetState, type Persona } from "../../state";
import { MaturityStat } from "../../components/indexParts";
import { docHref, type Route } from "../../routes";
import { Empty, Section, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { Crumb, DocHeader, DocView, SectionCrumb, docGo, type DocPageProps } from "../../components/doc/DocPage";
import { openAcross, OpenTab } from "../../components/doc/Open";
import { StepsList, STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { ABOUT_TAB, About } from "../../components/doc/About";
import { ReadinessFor } from "../../components/doc/ReadinessParts";
import { CapabilityTable } from "../../components/doc/CapabilityTable";
import { Missing } from "../../components/doc/Missing";
import { DocBody, RelatedGroup, areasOfFeatures, relatedAreas, relatedConstraints, relatedFeatures, relatedInitiatives } from "../../components/doc/Related";
import { ExposureFigure, ExposureWhy, MaturityWhy, ReadinessFigure, ReadinessWhy, WhySection, whyHref } from "../../components/doc/Standing";

/* A persona's page, or what shows when it isn't in the projects showing. */
export default function PersonaView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const persona = find(state.personas, id);
  if (!persona) return <Missing kind="persona" id={id} />;
  return <PersonaPage persona={persona} route={route} {...docGo(state)} />;
}

/*
 * A persona, laid out as every doc page is: under Personas, who they are
 * and the role they hold, and how ready what serves them is, its maturity
 * and exposure, each saying in a few words what causes it. Beside its tabs,
 * always in sight, the areas and features that serve them, the constraints
 * their problems must keep to, and the initiatives whose work is for them.
 * Its first tab is who they are and why what serves them stands where it
 * does; then the problems they have, what serves them, by feature with how
 * ready each is for them, and its steps and what's open for them (only what
 * someone using it would notice). Everything on it counts only the
 * capabilities that serve them.
 */
export function PersonaPage({ persona, route, ...go }: DocPageProps & { persona: Persona }) {
  const { state } = go;
  const capabilities = persona.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
  const problems = persona.problems.flatMap((id) => find(state.problems, id) ?? []);
  const features = persona.features.flatMap((id) => find(state.features, id) ?? []);
  const loose = capabilities.filter((c) => !c.feature);
  const areas = areasOfFeatures(state, features);
  const bound = new Set(problems.flatMap((p) => p.constraints.map((c) => c.constraint)));
  const constraints = state.constraints.filter((c) => bound.has(c.id));
  const readiness = persona.readiness;
  const open = openAcross(capabilities, readiness, undefined, false);
  const best = readiness.steps[0] ?? null;
  const { name, role } = personaNameAndRole(persona);
  const of = `what serves ${persona.name}`;
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "overview", label: "Overview" },
    { id: "problems", label: "Their problems", term: "problem" as const, count: problems.length },
    { id: "serves", label: "What serves them", term: "capability" as const, count: capabilities.length },
    { id: STEPS_TAB, label: "Steps", term: "step" as const, count: stepCount(readiness) || undefined },
  ];
  const tab = currentTab(route, tabs);
  const first = tab === "overview";
  return (
    <DocView title={name} route={route}>
      <DocHeader
        state={state}
        kind="persona"
        doc={persona}
        kindNote={role}
        title={
          <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1.75 }}>
            <PersonaAvatar persona={persona} size={44} />
            {name}
          </Box>
        }
        trail={<SectionCrumb section="personas" label="Personas" />}
        stats={
          <>
            <ReadinessFigure readiness={readiness} of={`Readiness for ${name}`} href={whyHref(first, "readiness")} />
            <MaturityStat
              maturity={persona.maturity}
              band={persona.band}
              subject="persona"
              count={capabilities.filter((c) => c.stability).length}
              spread={capabilities.map((c) => c.stability)}
              of={of}
              href={whyHref(first, "maturity")}
            />
            <ExposureFigure readiness={readiness} exposure={persona.exposure} of={of} href={whyHref(first, "exposure")} />
          </>
        }
      />
      <DocBody
        related={
          <>
            <RelatedGroup label="Served in" term="area" items={relatedAreas(areas)} />
            <RelatedGroup label="Served by" term="feature" items={relatedFeatures(features)} empty="Nothing yet" />
            <RelatedGroup label="Bound by" term="constraint" items={relatedConstraints(constraints)} />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, persona.initiatives)} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} />
        {tab === "about" ? (
          <About {...go} kind="persona" doc={persona} />
        ) : tab === "overview" ? (
          <>
            <WhySection>
              <ReadinessWhy readiness={readiness} best={best} />
              <MaturityWhy
                capabilities={capabilities}
                note="Each started capability that serves them scores by its level, and counts by its weight, so what's stable counts most."
              />
              <ExposureWhy readiness={readiness} exposure={persona.exposure} />
            </WhySection>
          </>
        ) : tab === "problems" ? (
          <Section title="Their problems" term="problem" count={problems.length} note="What goes wrong for them today, and how ready what solves each is.">
            {problems.length ? <ProblemRows problems={problems} /> : <Empty>No problem names them yet.</Empty>}
          </Section>
        ) : tab === "serves" ? (
          <>
            {features.map((f) => (
              <Section
                key={f.id}
                title={
                  <Crumb href={docHref("feature", f.id)} icon={NAMES.feature.icon}>
                    {f.name}
                  </Crumb>
                }
                aside={<ReadinessFor state={state} forRef={`persona:${persona.id},feature:${f.id}`} of={`${f.name}'s readiness for ${name}`} started />}
              >
                <CapabilityTable state={state} capabilities={capabilities.filter((c) => c.feature === f.id)} />
              </Section>
            ))}
            {loose.length ? (
              <Section
                title={
                  <>
                    <Term id="capability">Capabilities</Term> in no <Term id="feature">feature</Term>
                  </>
                }
                count={loose.length}
              >
                <CapabilityTable state={state} capabilities={loose} />
              </Section>
            ) : null}
            {!capabilities.length ? <Empty>Nothing serves them yet.</Empty> : null}
          </>
        ) : (
          <>
            <StepsList state={state} readiness={readiness} forRef={`persona:${persona.id}`} />
            <OpenTab {...go} open={open} nothing="Nothing open for them: no open decisions or product gaps are written down in what serves them." />
          </>
        )}
      </DocBody>
    </DocView>
  );
}
