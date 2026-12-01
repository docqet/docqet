// docqet:implements capability:overview
import { ConceptChips } from "../../components/Concepts";
import { Term } from "../../components/term/Term";
import { initiativesOf } from "../../components/Initiatives";
import { featureConcepts, find, type DocqetState, type Feature } from "../../state";
import { MaturityStat } from "../../components/indexParts";
import { type Route } from "../../routes";
import { Empty, Section, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { AreaCrumb, DocHeader, DocView, SectionCrumb, TrailSep, docGo, type DocPageProps } from "../../components/doc/DocPage";
import { openAcross, OpenTab } from "../../components/doc/Open";
import { StepsList, STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { ABOUT_TAB, About } from "../../components/doc/About";
import { DecidedTab } from "../../components/doc/DecidedTab";
import { CapabilityTable } from "../../components/doc/CapabilityTable";
import { Missing } from "../../components/doc/Missing";
import { DocBody, RelatedGroup, problemsOfCapabilities, relatedInitiatives, relatedPersonas, relatedProblems } from "../../components/doc/Related";
import { ExposureFigure, ExposureWhy, MaturityWhy, ReadinessFigure, ReadinessWhy, WhySection, whyHref } from "../../components/doc/Standing";

/* A feature's page, or what shows when it isn't in the projects showing. */
export default function FeatureView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const feature = find(state.features, id);
  if (!feature) return <Missing kind="feature" id={id} />;
  return <FeaturePage feature={feature} route={route} {...docGo(state)} />;
}

/*
 * A feature, laid out as every doc page is: where it sits, its name and
 * sentence, and where it stands, readiness, maturity and exposure, each
 * saying in a few words what causes it; beside its tabs, what it's related
 * to; its first tab what it is and why it stands where it does; then its
 * capabilities, its steps, and what it's decided.
 */
export function FeaturePage({ feature, route, ...go }: DocPageProps & { feature: Feature }) {
  const { state, onConcept } = go;
  const capabilities = feature.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
  const concepts = featureConcepts(state, feature);
  const personas = state.personas.filter((p) => p.features.includes(feature.id));
  const readiness = feature.readiness;
  const open = openAcross(capabilities, readiness, { kind: "feature", doc: feature });
  const decided = feature.tradeoffs.length;
  const best = readiness.steps[0] ?? null;
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "overview", label: "Overview" },
    { id: "capabilities", label: "Capabilities", term: "capability" as const, count: capabilities.length },
    { id: STEPS_TAB, label: "Steps", term: "step" as const, count: stepCount(readiness) || undefined },
    ...(decided ? [{ id: "decided", label: "Decided not to build", term: "tradeoff" as const, count: decided }] : []),
  ];
  const tab = currentTab(route, tabs);
  const first = tab === "overview";
  return (
    <DocView title={feature.name} route={route}>
      <DocHeader
        state={state}
        kind="feature"
        doc={feature}
        trail={
          <>
            <SectionCrumb section="features" label="Features" />
            <TrailSep />
            {feature.area ? <AreaCrumb state={state} id={feature.area} /> : <span>In no area</span>}
          </>
        }
        stats={
          <>
            <ReadinessFigure readiness={readiness} of={`Readiness of ${feature.name}`} href={whyHref(first, "readiness")} />
            <MaturityStat
              maturity={feature.maturity}
              band={feature.band}
              subject="feature"
              count={capabilities.filter((c) => c.stability).length}
              spread={capabilities.map((c) => c.stability)}
              of={feature.name}
              href={whyHref(first, "maturity")}
            />
            <ExposureFigure readiness={readiness} exposure={feature.exposure} of={feature.name} href={whyHref(first, "exposure")} />
          </>
        }
      />
      <DocBody
        related={
          <>
            <RelatedGroup label="Serves" term="persona" items={relatedPersonas(personas)} empty="Nobody yet" />
            <RelatedGroup label="Solves" term="problem" items={relatedProblems(problemsOfCapabilities(state, capabilities))} empty="No problem yet" />
            {concepts.length ? (
              <RelatedGroup label="Uses" term="concept">
                <ConceptChips concepts={concepts} onOpen={onConcept} />
              </RelatedGroup>
            ) : null}
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} />
        {tab === "about" ? (
          <About {...go} kind="feature" doc={feature} />
        ) : tab === "overview" ? (
          <>
            <WhySection>
              <ReadinessWhy readiness={readiness} best={best} />
              <MaturityWhy capabilities={capabilities} />
              <ExposureWhy readiness={readiness} exposure={feature.exposure} />
            </WhySection>
          </>
        ) : tab === "capabilities" ? (
          capabilities.length ? (
            <Section title={<Term id="capability">Capabilities</Term>} count={capabilities.length}>
              <CapabilityTable state={state} capabilities={capabilities} />
            </Section>
          ) : (
            <Empty>A part the software doesn't have yet.</Empty>
          )
        ) : tab === STEPS_TAB ? (
          <>
            <StepsList state={state} readiness={readiness} forRef={`feature:${feature.id}`} here={feature} />
            <OpenTab {...go} open={open} here={feature} />
          </>
        ) : (
          <DecidedTab
            {...go}
            doc={feature}
            tradeoffs={feature.tradeoffs}
            tradeoffTitle="Decided not to build"
            tradeoffNote="Left out on purpose, each with the benefit and drawback of leaving it out."
          />
        )}
      </DocBody>
    </DocView>
  );
}
