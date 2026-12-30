// docqet:implements capability:narrow-to-an-initiative
import { areasOf, conceptsOf, entriesOf, find, type DocqetState, type Initiative, capabilitiesById } from "../../state";
import { type Route } from "../../routes";
import type { ScopeChoice } from "../../scope";
import { EntryList } from "../../components/Entries";
import { Section, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocHeader, docTrail, DocView, docGo, tabHref, type DocPageProps } from "../../components/doc/DocPage";
import { DECISIONS_TAB, DecisionsTab, GAPS_TAB, GapsTab, openAcross, openTabs, StepsTab } from "../../components/doc/Open";
import { STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { CapabilityList } from "../../components/doc/CapabilityList";
import { Missing, throughInitiative } from "../../components/doc/Missing";
import {
  DocBody,
  RelatedGroup,
  relatedConcepts,
  problemsOfCapabilities,
  relatedAreas,
  relatedFeatures,
  relatedPersonas,
  relatedProblems,
} from "../../components/doc/Related";
import { BiggestRiskFigure, EXPOSURE_TAB, ExposureTab, NextStepFigure, ReadinessFigure } from "../../components/doc/Standing";
import { Trail } from "../../components/doc/Trail";
import { FEEDBACK_TAB, useFeedbackTab } from "../../components/feedback/FeedbackTab";
import { UPDATES_TAB, useUpdatesTab } from "../../components/updates/UpdatesTab";

/*
 * An initiative's page, or what shows when it isn't in the projects showing,
 * or the lenses leave nothing of it, such as another initiative than the one
 * showing: then it offers to look through it instead, if it's one of
 * those in the projects showing, which `choices` are, read through no scope.
 */
export default function InitiativeView({ state, id, route, choices }: { state: DocqetState; id: string; route: Route; choices: ScopeChoice[] }) {
  const initiative = find(state.initiatives, id);
  if (!initiative) {
    const hidden = choices.find((c) => c.id === id);
    return <Missing kind="initiative" id={id} instead={hidden ? { href: throughInitiative(id), label: `Look through ${hidden.name}` } : undefined} />;
  }
  return <InitiativePage initiative={initiative} route={route} {...docGo(state)} />;
}

/*
 * An initiative, laid out as every doc page is: under Initiatives in the
 * nav, its name and sentence, and three cards: how ready it is, with how far
 * along its capabilities are in words, the step that would raise it most,
 * and its biggest risk. Beside its tabs, who its work is for, the problems
 * it solves, the areas and features its capabilities are in, and the words
 * they use. Its tabs
 * are what it is; its capabilities in one list, least ready first, each
 * naming its feature; the entries they use, when they use any; its steps; its product gaps and decisions, each when
 * it has any; and last its exposure. Like a persona's page, everything on it counts only its
 * capabilities.
 */
export function InitiativePage({ initiative, route, ...go }: DocPageProps & { initiative: Initiative }) {
  const { state } = go;
  const capabilities = capabilitiesById(state, initiative.capabilities);
  const concepts = conceptsOf(state, initiative.capabilities);
  const entries = entriesOf(state, capabilities);
  const features = initiative.features.flatMap((id) => find(state.features, id) ?? []);
  const areas = areasOf(state, capabilities).flatMap((id) => find(state.areas, id) ?? []);
  const readiness = initiative.readiness;
  const open = openAcross(state, capabilities, readiness, undefined, false);
  const personas = initiative.personas.flatMap((id) => find(state.personas, id) ?? []);
  const name = initiative.name;
  const feedback = useFeedbackTab(state, { kind: "initiative", id: initiative.id });
  const updates = useUpdatesTab(state, { kind: "initiative", id: initiative.id });
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "capabilities", label: "Capabilities", term: "capability", count: capabilities.length },
    ...(entries.length ? [{ id: "entries", label: "Entries", term: "entry" as const, count: entries.length }] : []),
    { id: STEPS_TAB, label: "Steps", term: "step", count: stepCount(readiness) || undefined },
    ...openTabs(open),
    ...feedback.tab,
    ...updates.tab,
    EXPOSURE_TAB,
  ];
  const landing = landingTab(tabs, aboutIsEmpty("initiative", initiative, go));
  const tab = currentTab(route, tabs, landing);
  return (
    <DocView title={name} route={route}>
      <DocBody
        here={{ state, kind: "initiative", id: initiative.id }}
        trail={docTrail(state, initiative, <Trail state={state} route={route} />)}
        header={<DocHeader state={state} kind="initiative" doc={initiative} />}
        figures={
          <>
            <ReadinessFigure readiness={readiness} of={{ kind: "initiative", name, id: initiative.id }} from="that are part of it" href={tabHref(STEPS_TAB)} />
            <NextStepFigure readiness={readiness} start={capabilities.find((c) => !c.stability)?.name} />
            <BiggestRiskFigure readiness={readiness} exposure={initiative.exposure} />
          </>
        }
        related={
          <>
            <RelatedGroup label="For" term="persona" items={relatedPersonas(personas)} />
            <RelatedGroup through label="Solves" term="problem" items={relatedProblems(problemsOfCapabilities(state, capabilities))} />
            <RelatedGroup through label="Areas" term="area" items={relatedAreas(areas)} />
            <RelatedGroup through label="Features" term="feature" items={relatedFeatures(features)} />
            <RelatedGroup through label="Concepts" term="concept" items={relatedConcepts(concepts)} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === "about" ? (
          <About {...go} kind="initiative" doc={initiative} />
        ) : tab === FEEDBACK_TAB ? (
          feedback.body
        ) : tab === UPDATES_TAB ? (
          updates.body
        ) : tab === STEPS_TAB ? (
          <StepsTab state={state} readiness={readiness} forRef={`initiative:${initiative.id}`} />
        ) : tab === "capabilities" ? (
          <Section title="Capabilities" term="capability" note="The work it's made of, in whichever feature.">
            <CapabilityList state={state} capabilities={capabilities} empty="None of its capabilities is in the scope showing." />
          </Section>
        ) : tab === "entries" ? (
          <Section title="Entries" term="entry" note="Those its capabilities use, with which use each.">
            <EntryList state={state} entries={entries} by={capabilities} />
          </Section>
        ) : tab === GAPS_TAB ? (
          <GapsTab state={state} open={open} />
        ) : tab === DECISIONS_TAB ? (
          <DecisionsTab state={state} open={open} />
        ) : (
          <ExposureTab state={state} of={{ kind: "initiative", name, id: initiative.id }} readiness={readiness} exposure={initiative.exposure} />
        )}
      </DocBody>
    </DocView>
  );
}
