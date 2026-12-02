// docqet:implements capability:view-problems
import { relatedSubjectTo } from "./components/SubjectTo";
import { capabilitiesById, find, type DocqetState, type Problem } from "../../state";
import { type Route } from "../../routes";
import { Empty, Section, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocHeader, DocView, docGo, tabHref, type DocPageProps } from "../../components/doc/DocPage";
import { DECISIONS_TAB, DecisionsTab, GAPS_TAB, GapsTab, openAcross, openTabs, StepsTab } from "../../components/doc/Open";
import { STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { CapabilityTable } from "../../components/doc/CapabilityTable";
import { Missing } from "../../components/doc/Missing";
import { initiativesOf } from "../../components/Initiatives";
import { DocBody, RelatedGroup, areasOfFeatures, relatedAreas, relatedInitiatives, relatedPersonas, relatedSolutions } from "../../components/doc/Related";
import { docHref } from "../../routes";
import { DragFigure, EXPOSURE_TAB, ExposureTab, NextStepFigure, ReadinessFigure } from "../../components/doc/Standing";
import { Trail } from "../../components/doc/Trail";
import { hereOf } from "../../components/doc/DocMap";

/* A problem's page, or what shows when it isn't in the projects showing. */
export default function ProblemView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const problem = find(state.problems, id);
  if (!problem) return <Missing kind="problem" id={id} />;
  return <ProblemPage problem={problem} route={route} {...docGo(state)} />;
}

/*
 * A problem, laid out as every doc page is: under Problems, what it is, how
 * ready what solves it is, what drags that most, and the step that would
 * raise it most, or, with nothing started, the first thing to start. Beside
 * its tabs, always in sight, who has it, what any solution must keep to,
 * each marked with whether that's kept and shown to be, the areas and
 * features addressing it, each with how it says it does, and the
 * initiatives they're in. It says "addressed", not "solved", since what
 * addresses it may be far from ready. Its tabs: what it is; what solves
 * it, feature by feature, each with how and the capabilities it relies on,
 * least ready first; its steps; its gaps and decisions, each
 * when it has any (only what someone using it would notice); and last its
 * exposure. Like a persona's page, everything on it counts only the
 * capabilities that solve it. One nothing solves says so.
 */
export function ProblemPage({ problem, route, ...go }: DocPageProps & { problem: Problem }) {
  const { state } = go;
  const capabilities = capabilitiesById(state, problem.capabilities);
  const solutions = problem.features.flatMap((s) => {
    const feature = find(state.features, s.feature);
    return feature ? [{ feature, how: s.how, capabilities: capabilities.filter((c) => c.feature === feature.id) }] : [];
  });
  const features = solutions.map((s) => s.feature);
  const personas = problem.personas.flatMap((id) => find(state.personas, id) ?? []);
  const areas = areasOfFeatures(state, features);
  const readiness = problem.readiness;
  const open = openAcross(state, capabilities, readiness, problem, false);
  const name = problem.name;
  const of = `what solves “${name}”`;
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "solves", label: "What solves it", term: "feature" as const, count: solutions.length },
    { id: STEPS_TAB, label: "Steps", term: "step" as const, count: stepCount(readiness) || undefined },
    ...openTabs(open),
    EXPOSURE_TAB,
  ];
  const landing = landingTab(tabs, aboutIsEmpty("problem", problem, go));
  const tab = currentTab(route, tabs, landing);
  return (
    <DocView title={name} route={route}>
      <DocHeader
        state={state}
        kind="problem"
        doc={problem}
        trail={<Trail state={state} route={route} />}
        stats={
          <>
            <ReadinessFigure readiness={readiness} of={`Readiness of ${of}`} href={tabHref(STEPS_TAB)} />
            <DragFigure readiness={readiness} exposure={problem.exposure} href={tabHref(EXPOSURE_TAB.id)} />
            <NextStepFigure readiness={readiness} start={readiness.notStarted[0]?.name} />
          </>
        }
      />
      <DocBody
        here={hereOf("problem", problem.name)}
        related={
          <>
            <RelatedGroup label="Who has it" term="persona" items={relatedPersonas(personas)} />
            <RelatedGroup label="Must keep to" term="constraint" items={relatedSubjectTo(state, problem)} />
            <RelatedGroup label="Addressed in" term="area" items={relatedAreas(areas)} />
            <RelatedGroup label="Addressed by" term="feature" items={relatedSolutions(state, problem)} />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === ABOUT_TAB.id ? (
          <About {...go} kind="problem" doc={problem} />
        ) : tab === "solves" ? (
          solutions.length ? (
            solutions.map((s) => (
              <Section key={s.feature.id} title={<a href={docHref("feature", s.feature.id)}>{s.feature.name}</a>} term="feature" note={s.how ?? undefined}>
                {s.capabilities.length ? <CapabilityTable state={state} capabilities={s.capabilities} /> : <Empty>None of its capabilities are showing.</Empty>}
              </Section>
            ))
          ) : (
            <Section title="What solves it" term="feature">
              <Empty>Nothing solves it yet. It&rsquo;s a problem the software doesn&rsquo;t answer yet.</Empty>
            </Section>
          )
        ) : tab === STEPS_TAB ? (
          <StepsTab state={state} readiness={readiness} forRef={`problem:${problem.id}`} here={problem} />
        ) : tab === GAPS_TAB ? (
          <GapsTab state={state} open={open} />
        ) : tab === DECISIONS_TAB ? (
          <DecisionsTab state={state} open={open} />
        ) : (
          <ExposureTab state={state} readiness={readiness} exposure={problem.exposure} here={problem} />
        )}
      </DocBody>
    </DocView>
  );
}
