// docqet:implements capability:problems
import { Term } from "../../components/term/Term";
import { NAMES } from "../../components/names";
import { relatedSubjectTo } from "./components/SubjectTo";
import { byFeature, capabilitiesById, find, type DocqetState, type Problem } from "../../state";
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
import { initiativesOf } from "../../components/Initiatives";
import { DocBody, RelatedGroup, areasOfFeatures, relatedAreas, relatedFeatures, relatedInitiatives, relatedPersonas } from "../../components/doc/Related";
import { ExposureFigure, ExposureWhy, MaturityWhy, ReadinessFigure, ReadinessWhy, WhySection, whyHref } from "../../components/doc/Standing";

/* A problem's page, or what shows when it isn't in the projects showing. */
export default function ProblemView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const problem = find(state.problems, id);
  if (!problem) return <Missing kind="problem" id={id} />;
  return <ProblemPage problem={problem} route={route} {...docGo(state)} />;
}

/*
 * A problem, laid out as every doc page is: under Problems, what it is, and
 * how ready what solves it is, its maturity and exposure, each saying in a
 * few words what causes it. Beside its tabs, always in sight, who has it,
 * what any solution must keep to, each marked with whether anything solving
 * it does, the areas and features solving it, and the initiatives they're
 * in. Its first tab is what it is and why what solves it stands where it
 * does; then the capabilities that solve it, by feature with how ready each
 * is for it, and their steps and what's open in them (only what someone
 * using it would notice). Like a persona's page, everything on it counts
 * only the capabilities that solve it. One nothing solves says so.
 */
export function ProblemPage({ problem, route, ...go }: DocPageProps & { problem: Problem }) {
  const { state } = go;
  const capabilities = capabilitiesById(state, problem.capabilities);
  const groups = byFeature(state, problem.capabilities);
  const features = groups.flatMap((g) => g.feature ?? []);
  const loose = groups.find((g) => !g.feature)?.capabilities ?? [];
  const personas = problem.personas.flatMap((id) => find(state.personas, id) ?? []);
  const areas = areasOfFeatures(state, features);
  const readiness = problem.readiness;
  const open = openAcross(capabilities, readiness, undefined, false);
  const best = readiness.steps[0] ?? null;
  const name = problem.name;
  const of = `what solves “${name}”`;
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "overview", label: "Overview" },
    { id: "solves", label: "What solves it", term: "capability" as const, count: capabilities.length },
    { id: STEPS_TAB, label: "Steps", term: "step" as const, count: stepCount(readiness) || undefined },
  ];
  const tab = currentTab(route, tabs);
  const first = tab === "overview";
  return (
    <DocView title={name} route={route}>
      <DocHeader
        state={state}
        kind="problem"
        doc={problem}
        trail={<SectionCrumb section="problems" label="Problems" />}
        stats={
          <>
            <ReadinessFigure readiness={readiness} of={`Readiness of ${of}`} href={whyHref(first, "readiness")} />
            <MaturityStat
              maturity={problem.maturity}
              band={problem.band}
              subject="problem"
              count={capabilities.filter((c) => c.stability).length}
              spread={capabilities.map((c) => c.stability)}
              of={of}
              href={whyHref(first, "maturity")}
            />
            <ExposureFigure readiness={readiness} exposure={problem.exposure} of={of} href={whyHref(first, "exposure")} />
          </>
        }
      />
      <DocBody
        related={
          <>
            <RelatedGroup label="Who has it" term="persona" items={relatedPersonas(personas)} empty="No persona is named" />
            <RelatedGroup label="Must keep to" term="constraint" items={relatedSubjectTo(state, problem)} />
            <RelatedGroup label="Solved in" term="area" items={relatedAreas(areas)} />
            <RelatedGroup label="Solved by" term="feature" items={relatedFeatures(features)} empty="Nothing yet" />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} />
        {tab === "about" ? (
          <About {...go} kind="problem" doc={problem} />
        ) : tab === "overview" ? (
          <>
            <WhySection>
              <ReadinessWhy readiness={readiness} best={best} />
              <MaturityWhy
                capabilities={capabilities}
                note="Each started capability that solves it scores by its level, and counts by its weight, so what's stable counts most."
              />
              <ExposureWhy readiness={readiness} exposure={problem.exposure} />
            </WhySection>
          </>
        ) : tab === "solves" ? (
          <>
            {features.map((f) => (
              <Section
                key={f.id}
                title={
                  <Crumb href={docHref("feature", f.id)} icon={NAMES.feature.icon}>
                    {f.name}
                  </Crumb>
                }
                aside={<ReadinessFor state={state} forRef={`problem:${problem.id},feature:${f.id}`} of={`${f.name}'s readiness for “${name}”`} started />}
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
            {!capabilities.length ? <Empty>Nothing solves it yet. It&rsquo;s a problem the software doesn&rsquo;t answer yet.</Empty> : null}
          </>
        ) : (
          <>
            <StepsList state={state} readiness={readiness} forRef={`problem:${problem.id}`} />
            <OpenTab {...go} open={open} nothing="Nothing open: no open decisions or product gaps are written down in what solves it." />
          </>
        )}
      </DocBody>
    </DocView>
  );
}
