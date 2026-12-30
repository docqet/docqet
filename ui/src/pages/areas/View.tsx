// docqet:implements capability:view-problems-at-a-glance
import { Term } from "../../components/term/Term";
import { initiativesOf } from "../../components/Initiatives";
import { Excerpt } from "../../components/markdown/Markdown";
import { CapabilityList } from "../../components/doc/CapabilityList";
import { areaCapabilities, conceptsOf, find, type Area, type DocqetState } from "../../state";
import { type Route } from "../../routes";
import { Empty, Section, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocHeader, docTrail, DocView, docGo, tabHref, type DocPageProps } from "../../components/doc/DocPage";
import { DECISIONS_TAB, DecisionsTab, GAPS_TAB, GapsTab, openAcross, openTabs, StepsTab } from "../../components/doc/Open";
import { STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { TradeoffsTab } from "../../components/doc/TradeoffsTab";
import { Missing } from "../../components/doc/Missing";
import {
  DocBody,
  RelatedGroup,
  relatedConcepts,
  personasOfCapabilities,
  problemsOfCapabilities,
  relatedInitiatives,
  relatedPersonas,
  relatedProblems,
  usersOfCapabilities,
} from "../../components/doc/Related";
import { BiggestRiskFigure, EXPOSURE_TAB, ExposureTab, NextStepFigure, ReadinessFigure } from "../../components/doc/Standing";
import { Trail } from "../../components/doc/Trail";
import { AreaRules } from "./components/AreaRules";
import { FEEDBACK_TAB, useFeedbackTab } from "../../components/feedback/FeedbackTab";
import { UPDATES_TAB, useUpdatesTab } from "../../components/updates/UpdatesTab";

/* An area's page, or what shows when it isn't in the projects showing. */
export default function AreaView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const area = find(state.areas, id);
  if (!area) return <Missing kind="area" id={id} />;
  return <AreaPage area={area} route={route} {...docGo(state)} />;
}

/*
 * An area, laid out as every doc page is: under Features in the nav, its
 * name and sentence, and three cards: how ready it is, with how far along
 * its capabilities are in words, the step that would raise it most, and its
 * biggest risk. Beside its tabs, what its capabilities are related to: who
 * uses them, who they serve, what they solve, the words they use and the initiatives they're in. Its features aren't there: they're its
 * parts, on a tab of their own. Its tabs are what it is, its features, each
 * with its capabilities, as capabilities are listed everywhere, the rules
 * they all keep to, with which of them do, when it follows any, the
 * tradeoffs it's made, its steps, its gaps and
 * decisions, each when it has any, and last its exposure.
 */
export function AreaPage({ area, route, ...go }: DocPageProps & { area: Area }) {
  const { state } = go;
  const features = area.features.flatMap((id) => find(state.features, id) ?? []);
  const capabilities = areaCapabilities(state, area);
  const rules = area.rules.flatMap((id) => find(state.rules, id) ?? []);
  const concepts = conceptsOf(state, area.capabilities);
  const readiness = area.readiness;
  const open = openAcross(state, capabilities, readiness, area);
  const tradeoffs = area.tradeoffs.length;
  const feedback = useFeedbackTab(state, { kind: "area", id: area.id });
  const updates = useUpdatesTab(state, { kind: "area", id: area.id });
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "features", label: "Features", term: "feature", count: features.length },
    ...(rules.length ? [{ id: "rules", label: "Rules", term: "rule" as const, count: rules.length }] : []),
    ...(tradeoffs ? [{ id: "tradeoffs", label: "Tradeoffs", term: "tradeoff" as const, count: tradeoffs }] : []),
    { id: STEPS_TAB, label: "Steps", term: "step", count: stepCount(readiness) || undefined },
    ...openTabs(open),
    ...feedback.tab,
    ...updates.tab,
    EXPOSURE_TAB,
  ];
  const landing = landingTab(tabs, aboutIsEmpty("area", area, go));
  const tab = currentTab(route, tabs, landing);
  return (
    <DocView title={area.name} route={route}>
      <DocBody
        here={{ state, kind: "area", id: area.id }}
        trail={docTrail(state, area, <Trail state={state} route={route} />)}
        header={<DocHeader state={state} kind="area" doc={area} />}
        figures={
          <>
            <ReadinessFigure readiness={readiness} of={{ kind: "area", name: area.name, id: area.id }} from="in its features" href={tabHref(STEPS_TAB)} />
            <NextStepFigure readiness={readiness} start={capabilities.find((c) => !c.stability)?.name} />
            <BiggestRiskFigure readiness={readiness} exposure={area.exposure} />
          </>
        }
        related={
          <>
            <RelatedGroup through label="Used by" term="uses" items={relatedPersonas(usersOfCapabilities(state, capabilities))} />
            <RelatedGroup through label="Serves" term="serves" items={relatedPersonas(personasOfCapabilities(state, capabilities))} />
            <RelatedGroup through label="Solves" term="problem" items={relatedProblems(problemsOfCapabilities(state, capabilities))} />
            <RelatedGroup through label="Concepts" term="concept" items={relatedConcepts(concepts)} />
            <RelatedGroup through label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === "about" ? (
          <About {...go} kind="area" doc={area} />
        ) : tab === FEEDBACK_TAB ? (
          feedback.body
        ) : tab === UPDATES_TAB ? (
          updates.body
        ) : tab === "features" ? (
          <Section title={<Term id="feature">Features</Term>} note="Its features, each with its readiness, and their capabilities.">
            {features.length ? (
              <CapabilityList
                state={state}
                capabilities={capabilities}
                features={features.map((f) => ({ feature: f, note: f.description ? <Excerpt text={f.description} lines={1} /> : undefined, whole: true }))}
                empty="None of their capabilities are showing."
              />
            ) : (
              <Empty>No feature names it yet.</Empty>
            )}
          </Section>
        ) : tab === "rules" ? (
          <Section title={<Term id="rule">Rules</Term>} note="What every feature in it keeps to, and whether each one does.">
            <AreaRules state={state} rules={rules} features={features} />
          </Section>
        ) : tab === "tradeoffs" ? (
          <TradeoffsTab
            {...go}
            doc={area}
            tradeoffs={area.tradeoffs}
            note="Choices made on purpose for it, each with the benefit and drawback that came with it."
          />
        ) : tab === STEPS_TAB ? (
          <StepsTab state={state} readiness={readiness} forRef={`area:${area.id}`} here={area} />
        ) : tab === GAPS_TAB ? (
          <GapsTab state={state} open={open} />
        ) : tab === DECISIONS_TAB ? (
          <DecisionsTab state={state} open={open} />
        ) : (
          <ExposureTab state={state} of={{ kind: "area", name: area.name, id: area.id }} readiness={readiness} exposure={area.exposure} here={area} />
        )}
      </DocBody>
    </DocView>
  );
}
