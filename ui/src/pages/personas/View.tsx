// docqet:implements capability:view-personas
import { PersonaAvatar, PersonaTitleRole } from "../../components/Personas";
import { PROBLEM_FILTERS, PROBLEM_ORDERS, problemColumns, problemText } from "../../components/Problems";
import { featuresServing, find, type DocqetState, type Persona } from "../../state";
import { docHref, type Route } from "../../routes";
import { Section, Stat, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocHeader, docTrail, DocView, docGo, tabHref, type DocPageProps } from "../../components/doc/DocPage";
import { DECISIONS_TAB, DecisionsTab, GAPS_TAB, GapsTab, openAcross, openTabs, StepsTab } from "../../components/doc/Open";
import { STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { CapabilityList } from "../../components/doc/CapabilityList";
import { Listing } from "../../components/list/Listing";
import { Missing } from "../../components/doc/Missing";
import { DocBody, RelatedGroup, areasOfFeatures, relatedAreas, relatedFeatures, relatedInitiatives } from "../../components/doc/Related";
import { BiggestRiskFigure, EXPOSURE_TAB, ExposureTab, NextStepFigure, ReadinessFigure } from "../../components/doc/Standing";
import { Trail } from "../../components/doc/Trail";
import { FEEDBACK_TAB, useFeedbackTab } from "../../components/feedback/FeedbackTab";
import { UPDATES_TAB, useUpdatesTab } from "../../components/updates/UpdatesTab";

/* A persona's page, or what shows when it isn't in the projects showing. */
export default function PersonaView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const persona = find(state.personas, id);
  if (!persona) return <Missing kind="persona" id={id} />;
  return <PersonaPage persona={persona} route={route} {...docGo(state)} />;
}

/*
 * A persona, laid out as every doc page is: under Personas, who they are
 * and the role they hold, how ready what they use is, the step that would
 * raise it most, and its biggest risk, as on every page with a readiness. Beside its tabs, always in sight, the features they use and the areas those are in, the
 * features that serve them, whoever uses those, and the
 * initiatives whose work is for them. Its tabs: who they are; their
 * problems, as on the Problems page, each with how ready what solves it is,
 * whoever uses that; the capabilities they use, as on
 * the Features page, least ready first or under each feature; its steps;
 * its gaps and decisions,
 * each when it has any (only what someone using it would notice); and last
 * its exposure. Everything else on it counts only the capabilities they
 * use. With none, its readiness says no capability says it's used by them,
 * rather than counting what serves them instead.
 */
export function PersonaPage({ persona, route, ...go }: DocPageProps & { persona: Persona }) {
  const { state } = go;
  const capabilities = persona.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
  const problems = persona.problems.flatMap((id) => find(state.problems, id) ?? []);
  const features = persona.features.flatMap((id) => find(state.features, id) ?? []);
  const serving = featuresServing(state, persona).flatMap((id) => find(state.features, id) ?? []);
  const areas = areasOfFeatures(state, features);
  const readiness = persona.readiness;
  const open = openAcross(state, capabilities, readiness, persona, false);
  const name = persona.name;
  const feedback = useFeedbackTab(state, { kind: "persona", id: persona.id });
  const updates = useUpdatesTab(state, { kind: "persona", id: persona.id });
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "problems", label: "Problems", term: "problem" as const, count: problems.length },
    { id: "capabilities", label: "Capabilities", term: "capability" as const, count: capabilities.length },
    { id: STEPS_TAB, label: "Steps", term: "step" as const, count: stepCount(readiness) || undefined },
    ...openTabs(open),
    ...feedback.tab,
    ...updates.tab,
    EXPOSURE_TAB,
  ];
  const landing = landingTab(tabs, aboutIsEmpty("persona", persona, go));
  const tab = currentTab(route, tabs, landing);
  return (
    <DocView title={name} route={route}>
      <DocBody
        here={{ state, kind: "persona", id: persona.id }}
        trail={docTrail(state, persona, <Trail state={state} route={route} />)}
        header={
          <DocHeader
            state={state}
            kind="persona"
            doc={persona}
            kindNote={persona.title || persona.role ? <PersonaTitleRole persona={persona} /> : null}
            icon={<PersonaAvatar persona={persona} size={44} />}
          />
        }
        figures={
          <>
            {capabilities.length ? (
              <ReadinessFigure readiness={readiness} of={{ kind: "persona", name, id: persona.id }} from={`${name} uses`} href={tabHref(STEPS_TAB)} />
            ) : (
              <Stat label="Readiness" term="readiness" value="Nothing used" note="No capability says it's used by them yet" href={tabHref("capabilities")} />
            )}
            <NextStepFigure readiness={readiness} start={readiness.notStarted[0]?.name} />
            <BiggestRiskFigure readiness={readiness} exposure={persona.exposure} />
          </>
        }
        related={
          <>
            <RelatedGroup through label="Uses" term="uses" items={relatedFeatures(features)} />
            <RelatedGroup through label="Areas they use" term="area" items={relatedAreas(areas)} />
            <RelatedGroup through label="Served by" term="serves" items={relatedFeatures(serving)} />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, persona.initiatives)} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === ABOUT_TAB.id ? (
          <About {...go} kind="persona" doc={persona} />
        ) : tab === FEEDBACK_TAB ? (
          feedback.body
        ) : tab === UPDATES_TAB ? (
          updates.body
        ) : tab === "problems" ? (
          <Section
            title="Problems"
            term="problem"
            note="What goes wrong for them today, and how ready what serves them on each is: everything that solves it, whoever uses it."
          >
            <Listing
              rows={problems}
              rowKey={(p) => p.id}
              href={(p) => docHref("problem", p.id)}
              of={{ one: "problem", many: "problems" }}
              title={null}
              search={problemText}
              filters={PROBLEM_FILTERS}
              orders={PROBLEM_ORDERS}
              columns={problemColumns(state)}
              empty="No problem names them yet."
            />
          </Section>
        ) : tab === "capabilities" ? (
          <Section
            title="Capabilities"
            term="capability"
            note="Every capability they take the action of themselves, in whichever feature. Their readiness counts these alone."
          >
            <CapabilityList state={state} capabilities={capabilities} empty="No capability says it's used by them yet." />
          </Section>
        ) : tab === STEPS_TAB ? (
          <StepsTab state={state} readiness={readiness} forRef={`persona:${persona.id}`} here={persona} />
        ) : tab === GAPS_TAB ? (
          <GapsTab state={state} open={open} />
        ) : tab === DECISIONS_TAB ? (
          <DecisionsTab state={state} open={open} />
        ) : (
          <ExposureTab state={state} of={{ kind: "persona", name, id: persona.id }} readiness={readiness} exposure={persona.exposure} here={persona} />
        )}
      </DocBody>
    </DocView>
  );
}
