// docqet:implements capability:view-problems
import { capabilitiesById, find, type DocqetState, type Problem } from "../../state";
import { type Route } from "../../routes";
import { Empty, Section, Stat, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocHeader, docTrail, DocView, docGo, tabHref, type DocPageProps } from "../../components/doc/DocPage";
import { DECISIONS_TAB, DecisionsTab, GAPS_TAB, GapsTab, openAcross, openTabs, StepsTab } from "../../components/doc/Open";
import { STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { CapabilityList } from "../../components/doc/CapabilityList";
import { Missing } from "../../components/doc/Missing";
import { initiativesOf } from "../../components/Initiatives";
import { DocBody, RelatedGroup, areasOfFeatures, relatedAreas, relatedInitiatives, relatedPersonas } from "../../components/doc/Related";
import { BiggestRiskFigure, EXPOSURE_TAB, ExposureTab, NextStepFigure, ReadinessFigure } from "../../components/doc/Standing";
import { Trail } from "../../components/doc/Trail";
import { FEEDBACK_TAB, useFeedbackTab } from "../../components/feedback/FeedbackTab";
import { UPDATES_TAB, useUpdatesTab } from "../../components/updates/UpdatesTab";

/* A problem's page, or what shows when it isn't in the projects showing. */
export default function ProblemView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const problem = find(state.problems, id);
  if (!problem) return <Missing kind="problem" id={id} />;
  return <ProblemPage problem={problem} route={route} {...docGo(state)} />;
}

/*
 * A problem, laid out as every doc page is: under Problems, what it is, how
 * ready what solves it is, the step that would raise it most, or, with
 * nothing started, the first thing to start, and its biggest risk; with
 * nothing addressing it, its readiness says it's unaddressed. Beside
 * its tabs, always in sight, who has it, the areas addressing it, and the initiatives they're in. The features addressing
 * it are its Features tab, so they aren't in the rail too. It says "addressed", not "solved", since what
 * addresses it may be far from ready. Its tabs: what it is; what solves
 * it, as capabilities are listed everywhere, under each feature with how
 * it solves it, to order otherwise too; its steps; its gaps and decisions, each
 * when it has any (only what someone using it would notice); and last its
 * exposure. Like a persona's page, everything on it counts only the
 * capabilities that solve it. One nothing solves says so.
 */
export function ProblemPage({ problem, route, ...go }: DocPageProps & { problem: Problem }) {
  const { state } = go;
  const capabilities = capabilitiesById(state, problem.capabilities);
  const solutions = problem.features.flatMap((s) => {
    const feature = find(state.features, s.feature);
    return feature ? [{ feature, how: s.how }] : [];
  });
  const features = solutions.map((s) => s.feature);
  const personas = problem.personas.flatMap((id) => find(state.personas, id) ?? []);
  const areas = areasOfFeatures(state, features);
  const readiness = problem.readiness;
  const open = openAcross(state, capabilities, readiness, problem, false);
  const name = problem.name;
  const feedback = useFeedbackTab(state, { kind: "problem", id: problem.id });
  const updates = useUpdatesTab(state, { kind: "problem", id: problem.id });
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "features", label: "Features", term: "feature" as const, count: solutions.length },
    { id: STEPS_TAB, label: "Steps", term: "step" as const, count: stepCount(readiness) || undefined },
    ...openTabs(open),
    ...feedback.tab,
    ...updates.tab,
    EXPOSURE_TAB,
  ];
  const landing = landingTab(tabs, aboutIsEmpty("problem", problem, go));
  const tab = currentTab(route, tabs, landing);
  return (
    <DocView title={name} route={route}>
      <DocBody
        here={{ state, kind: "problem", id: problem.id }}
        trail={docTrail(state, problem, <Trail state={state} route={route} />)}
        header={<DocHeader state={state} kind="problem" doc={problem} />}
        figures={
          <>
            {capabilities.length ? (
              <ReadinessFigure
                readiness={readiness}
                of={{ kind: "problem", name, id: problem.id }}
                from="that solve it, whoever uses them"
                href={tabHref(STEPS_TAB)}
              />
            ) : (
              <Stat label="Readiness" term="readiness" value="Unaddressed" tone="warn" note="No capability addresses it yet" />
            )}
            <NextStepFigure readiness={readiness} start={readiness.notStarted[0]?.name} />
            <BiggestRiskFigure readiness={readiness} exposure={problem.exposure} />
          </>
        }
        related={
          <>
            <RelatedGroup label="Who has it" term="persona" items={relatedPersonas(personas)} />
            <RelatedGroup through label="Addressed in" term="area" items={relatedAreas(areas)} />
            <RelatedGroup through label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === ABOUT_TAB.id ? (
          <About {...go} kind="problem" doc={problem} />
        ) : tab === FEEDBACK_TAB ? (
          feedback.body
        ) : tab === UPDATES_TAB ? (
          updates.body
        ) : tab === "features" ? (
          <Section title="Features" term="feature" note="The features that solve it, each with how, and the capabilities of each that address it.">
            {solutions.length ? (
              <CapabilityList
                state={state}
                capabilities={capabilities}
                features={solutions.map((s) => ({ feature: s.feature, note: s.how }))}
                empty="None of their capabilities are showing."
              />
            ) : (
              <Empty>Nothing solves it yet. It&rsquo;s a problem the software doesn&rsquo;t answer yet.</Empty>
            )}
          </Section>
        ) : tab === STEPS_TAB ? (
          <StepsTab state={state} readiness={readiness} forRef={`problem:${problem.id}`} here={problem} />
        ) : tab === GAPS_TAB ? (
          <GapsTab state={state} open={open} />
        ) : tab === DECISIONS_TAB ? (
          <DecisionsTab state={state} open={open} />
        ) : (
          <ExposureTab state={state} of={{ kind: "problem", name, id: problem.id }} readiness={readiness} exposure={problem.exposure} here={problem} />
        )}
      </DocBody>
    </DocView>
  );
}
