// docqet:implements capability:view-problems
import { relatedSubjectTo } from "./components/SubjectTo";
import { byFeature, capabilitiesById, find, type DocqetState, type Problem } from "../../state";
import { type Route } from "../../routes";
import { Empty, Section, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocHeader, DocView, docGo, type DocPageProps } from "../../components/doc/DocPage";
import { openAcross, StepsTab } from "../../components/doc/Open";
import { STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { CapabilityTable } from "../../components/doc/CapabilityTable";
import { Missing } from "../../components/doc/Missing";
import { initiativesOf } from "../../components/Initiatives";
import { DocBody, RelatedGroup, areasOfFeatures, relatedAreas, relatedFeatures, relatedInitiatives, relatedPersonas } from "../../components/doc/Related";
import {
  DragFigure,
  ExposureWhy,
  MaturityWhy,
  NextStepFigure,
  ReadinessFigure,
  ReadinessWhy,
  WHY_TAB,
  WhySection,
  whyHref,
} from "../../components/doc/Standing";
import { Trail } from "../../components/doc/Trail";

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
 * features addressing it, and the initiatives they're in. It says
 * "addressed", not "solved", since what addresses it may be far from ready.
 * Its tabs: what it is; the capabilities that solve it, in one list across
 * features, least ready first; its steps, with what's open that no step
 * covers (only what someone using it would notice); and why it stands where
 * it does. Like a persona's page, everything on it counts only the
 * capabilities that solve it. One nothing solves says so.
 */
export function ProblemPage({ problem, route, ...go }: DocPageProps & { problem: Problem }) {
  const { state } = go;
  const capabilities = capabilitiesById(state, problem.capabilities);
  const features = byFeature(state, problem.capabilities).flatMap((g) => g.feature ?? []);
  const personas = problem.personas.flatMap((id) => find(state.personas, id) ?? []);
  const areas = areasOfFeatures(state, features);
  const readiness = problem.readiness;
  const open = openAcross(state, capabilities, readiness, problem, false);
  const best = readiness.steps[0] ?? null;
  const name = problem.name;
  const of = `what solves “${name}”`;
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "solves", label: "What solves it", term: "capability" as const, count: capabilities.length },
    { id: STEPS_TAB, label: "Steps", term: "step" as const, count: stepCount(readiness) || undefined },
    WHY_TAB,
  ];
  const landing = landingTab(tabs, aboutIsEmpty("problem", problem, go));
  const tab = currentTab(route, tabs, landing);
  const onWhy = tab === WHY_TAB.id;
  return (
    <DocView title={name} route={route}>
      <DocHeader
        state={state}
        kind="problem"
        doc={problem}
        trail={<Trail state={state} route={route} />}
        stats={
          <>
            <ReadinessFigure readiness={readiness} of={`Readiness of ${of}`} href={whyHref(onWhy, "readiness")} />
            <DragFigure readiness={readiness} exposure={problem.exposure} whyHref={whyHref(onWhy, "exposure")} />
            <NextStepFigure readiness={readiness} start={readiness.notStarted[0]?.name} />
          </>
        }
      />
      <DocBody
        related={
          <>
            <RelatedGroup label="Who has it" term="persona" items={relatedPersonas(personas)} />
            <RelatedGroup label="Must keep to" term="constraint" items={relatedSubjectTo(state, problem)} />
            <RelatedGroup label="Addressed in" term="area" items={relatedAreas(areas)} />
            <RelatedGroup label="Addressed by" term="feature" items={relatedFeatures(features)} />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === ABOUT_TAB.id ? (
          <About {...go} kind="problem" doc={problem} />
        ) : tab === "solves" ? (
          <Section title="What solves it" term="capability" note="Every capability that solves it, in whichever feature, least ready first.">
            {capabilities.length ? (
              <CapabilityTable state={state} capabilities={capabilities} features />
            ) : (
              <Empty>Nothing solves it yet. It&rsquo;s a problem the software doesn&rsquo;t answer yet.</Empty>
            )}
          </Section>
        ) : tab === STEPS_TAB ? (
          <StepsTab
            {...go}
            readiness={readiness}
            forRef={`problem:${problem.id}`}
            open={open}
            here={problem}
            nothing="Nothing open: no open decisions or product gaps are written down in what solves it."
          />
        ) : (
          <WhySection>
            <ReadinessWhy readiness={readiness} best={best} />
            <MaturityWhy
              capabilities={capabilities}
              note="Each started capability that solves it scores by its level, and counts by its weight, so what's stable counts most."
            />
            <ExposureWhy readiness={readiness} exposure={problem.exposure} />
          </WhySection>
        )}
      </DocBody>
    </DocView>
  );
}
