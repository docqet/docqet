// docqet:implements capability:view-problems-at-a-glance
import { ConceptChips } from "../../components/Concepts";
import { Term } from "../../components/term/Term";
import { initiativesOf } from "../../components/Initiatives";
import { featureConcepts, find, type DocqetState, type Feature } from "../../state";
import { type Route } from "../../routes";
import { Empty, Section, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocHeader, DocView, docGo, type DocPageProps } from "../../components/doc/DocPage";
import { ForNoProblemNote } from "../../components/doc/ForNoProblem";
import { DECISIONS_TAB, DecisionsTab, GAPS_TAB, GapsTab, openAcross, openTabs, StepsTab } from "../../components/doc/Open";
import { STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { TradeoffsTab } from "../../components/doc/TradeoffsTab";
import { CapabilityList } from "../../components/doc/CapabilityList";
import { Missing } from "../../components/doc/Missing";
import {
  DocBody,
  RelatedGroup,
  personasOfCapabilities,
  relatedClaims,
  relatedConstraints,
  relatedInitiatives,
  relatedPersonas,
  usersOfCapabilities,
} from "../../components/doc/Related";
import { DragFigure, EXPOSURE_TAB, ExposureTab, NextStepFigure, ReadinessFigure } from "../../components/doc/Standing";
import { tabHref } from "../../components/doc/DocPage";
import { Trail } from "../../components/doc/Trail";

/* A feature's page, or what shows when it isn't in the projects showing. */
export default function FeatureView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const feature = find(state.features, id);
  if (!feature) return <Missing kind="feature" id={id} />;
  return <FeaturePage feature={feature} route={route} {...docGo(state)} />;
}

/*
 * A feature, laid out as every doc page is: where it sits, its name and
 * sentence, and three cards: how ready it is, with how far along its
 * capabilities are in words, what drags it most, and the step that would
 * raise it most. Beside its tabs, who uses it, who it serves, what it solves, the
 * constraints its capabilities keep to, the words it uses and the
 * initiatives it's in. Its tabs are what it is, its capabilities, the
 * tradeoffs it's made, which support reaches for most, its steps, its gaps
 * and decisions, and last its exposure, what's behind it.
 */
export function FeaturePage({ feature, route, ...go }: DocPageProps & { feature: Feature }) {
  const { state, onConcept } = go;
  const capabilities = feature.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
  const ids = new Set(feature.capabilities);
  const concepts = featureConcepts(state, feature);
  const users = usersOfCapabilities(state, capabilities);
  const personas = personasOfCapabilities(state, capabilities);
  const constraints = state.constraints.filter((c) => c.capabilities.some((id) => ids.has(id)));
  const readiness = feature.readiness;
  const open = openAcross(state, capabilities, readiness, feature);
  const tradeoffs = feature.tradeoffs.length;
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "capabilities", label: "Capabilities", term: "capability", count: capabilities.length },
    ...(tradeoffs ? [{ id: "tradeoffs", label: "Tradeoffs", term: "tradeoff" as const, count: tradeoffs }] : []),
    { id: STEPS_TAB, label: "Steps", term: "step", count: stepCount(readiness) || undefined },
    ...openTabs(open),
    EXPOSURE_TAB,
  ];
  const landing = landingTab(tabs, aboutIsEmpty("feature", feature, go));
  const tab = currentTab(route, tabs, landing);
  return (
    <DocView title={feature.name} route={route}>
      <DocHeader
        state={state}
        kind="feature"
        doc={feature}
        kindNote={feature.solves.length ? null : <ForNoProblemNote />}
        trail={<Trail state={state} route={route} />}
        stats={
          <>
            <ReadinessFigure readiness={readiness} of={{ kind: "feature", name: feature.name, id: feature.id }} from="in it" href={tabHref(STEPS_TAB)} />
            <DragFigure readiness={readiness} exposure={feature.exposure} href={tabHref(EXPOSURE_TAB.id)} />
            <NextStepFigure readiness={readiness} start={capabilities.find((c) => !c.stability)?.name} />
          </>
        }
      />
      <DocBody
        here={{ state, kind: "feature", id: feature.id }}
        related={
          <>
            <RelatedGroup through label="Used by" term="uses" items={relatedPersonas(users)} />
            <RelatedGroup through label="Serves" term="serves" items={relatedPersonas(personas)} />
            <RelatedGroup label="Solves" term="problem" items={relatedClaims(state, feature)} />
            <RelatedGroup through label="Keeps to" term="constraint" items={relatedConstraints(constraints)} />
            {concepts.length ? (
              <RelatedGroup through label="Words it uses" term="concept">
                <ConceptChips concepts={concepts} onOpen={onConcept} />
              </RelatedGroup>
            ) : null}
            <RelatedGroup through label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === "about" ? (
          <About {...go} kind="feature" doc={feature} />
        ) : tab === "capabilities" ? (
          capabilities.length ? (
            <Section title={<Term id="capability">Capabilities</Term>}>
              <CapabilityList state={state} capabilities={capabilities} inFeature />
            </Section>
          ) : (
            <Empty>A part the software doesn&rsquo;t have yet.</Empty>
          )
        ) : tab === "tradeoffs" ? (
          <TradeoffsTab {...go} doc={feature} tradeoffs={feature.tradeoffs} note="Left out on purpose, each with the benefit and drawback of leaving it out." />
        ) : tab === STEPS_TAB ? (
          <StepsTab state={state} readiness={readiness} forRef={`feature:${feature.id}`} here={feature} />
        ) : tab === GAPS_TAB ? (
          <GapsTab state={state} open={open} />
        ) : tab === DECISIONS_TAB ? (
          <DecisionsTab state={state} open={open} />
        ) : (
          <ExposureTab state={state} readiness={readiness} exposure={feature.exposure} here={feature} />
        )}
      </DocBody>
    </DocView>
  );
}
