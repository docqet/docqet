// docqet:implements capability:view-problems-at-a-glance
import { Term } from "../../components/term/Term";
import { initiativesOf } from "../../components/Initiatives";
import { entriesOf, featureConcepts, find, type DocqetState, type Feature } from "../../state";
import { type Route } from "../../routes";
import { Empty, Section, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocHeader, docTrail, DocView, docGo, type DocPageProps } from "../../components/doc/DocPage";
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
  relatedConcepts,
  personasOfCapabilities,
  relatedClaims,
  relatedEntries,
  relatedInitiatives,
  relatedPersonas,
  usersOfCapabilities,
} from "../../components/doc/Related";
import { BiggestRiskFigure, EXPOSURE_TAB, ExposureTab, NextStepFigure, ReadinessFigure } from "../../components/doc/Standing";
import { tabHref } from "../../components/doc/DocPage";
import { Trail } from "../../components/doc/Trail";
import { FEEDBACK_TAB, useFeedbackTab } from "../../components/feedback/FeedbackTab";
import { UPDATES_TAB, useUpdatesTab } from "../../components/updates/UpdatesTab";

/* A feature's page, or what shows when it isn't in the projects showing. */
export default function FeatureView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const feature = find(state.features, id);
  if (!feature) return <Missing kind="feature" id={id} />;
  return <FeaturePage feature={feature} route={route} {...docGo(state)} />;
}

/*
 * A feature, laid out as every doc page is: where it sits, its name and
 * sentence, and three cards: how ready it is, with how far along its
 * capabilities are in words, the step that would raise it most, and its
 * biggest risk. Beside its tabs, who uses it, who it serves, what it solves, the concepts and
 * entries it uses and the initiatives it's in. Its tabs are what it is, its capabilities, the
 * tradeoffs it's made, which support reaches for most, its steps, its gaps
 * and decisions, and last its exposure, what's behind it.
 */
export function FeaturePage({ feature, route, ...go }: DocPageProps & { feature: Feature }) {
  const { state } = go;
  const capabilities = feature.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
  const concepts = featureConcepts(state, feature);
  const users = usersOfCapabilities(state, capabilities);
  const personas = personasOfCapabilities(state, capabilities);
  const readiness = feature.readiness;
  const open = openAcross(state, capabilities, readiness, feature);
  const tradeoffs = feature.tradeoffs.length;
  const feedback = useFeedbackTab(state, { kind: "feature", id: feature.id });
  const updates = useUpdatesTab(state, { kind: "feature", id: feature.id });
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "capabilities", label: "Capabilities", term: "capability", count: capabilities.length },
    ...(tradeoffs ? [{ id: "tradeoffs", label: "Tradeoffs", term: "tradeoff" as const, count: tradeoffs }] : []),
    { id: STEPS_TAB, label: "Steps", term: "step", count: stepCount(readiness) || undefined },
    ...openTabs(open),
    ...feedback.tab,
    ...updates.tab,
    EXPOSURE_TAB,
  ];
  const landing = landingTab(tabs, aboutIsEmpty("feature", feature, go));
  const tab = currentTab(route, tabs, landing);
  return (
    <DocView title={feature.name} route={route}>
      <DocBody
        here={{ state, kind: "feature", id: feature.id }}
        trail={docTrail(state, feature, <Trail state={state} route={route} />)}
        header={<DocHeader state={state} kind="feature" doc={feature} kindNote={feature.solves.length ? null : <ForNoProblemNote />} />}
        figures={
          <>
            <ReadinessFigure readiness={readiness} of={{ kind: "feature", name: feature.name, id: feature.id }} from="in it" href={tabHref(STEPS_TAB)} />
            <NextStepFigure readiness={readiness} start={capabilities.find((c) => !c.stability)?.name} />
            <BiggestRiskFigure readiness={readiness} exposure={feature.exposure} />
          </>
        }
        related={
          <>
            <RelatedGroup through label="Used by" term="uses" items={relatedPersonas(users)} />
            <RelatedGroup through label="Serves" term="serves" items={relatedPersonas(personas)} />
            <RelatedGroup label="Solves" term="problem" items={relatedClaims(state, feature)} />
            <RelatedGroup through label="Concepts" term="concept" items={relatedConcepts(concepts)} />
            <RelatedGroup through label="Entries" term="entry" items={relatedEntries(state, entriesOf(state, capabilities))} />
            <RelatedGroup through label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === "about" ? (
          <About {...go} kind="feature" doc={feature} />
        ) : tab === FEEDBACK_TAB ? (
          feedback.body
        ) : tab === UPDATES_TAB ? (
          updates.body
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
          <ExposureTab
            state={state}
            of={{ kind: "feature", name: feature.name, id: feature.id }}
            readiness={readiness}
            exposure={feature.exposure}
            here={feature}
          />
        )}
      </DocBody>
    </DocView>
  );
}
