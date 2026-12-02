// docqet:implements capability:narrow-to-an-initiative
import { areasOf, find, initiativesShowing, type DocqetState, type Initiative, capabilitiesById } from "../../state";
import { type Route } from "../../routes";
import { Empty, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocHeader, DocView, docGo, type DocPageProps } from "../../components/doc/DocPage";
import { openAcross, StepsTab } from "../../components/doc/Open";
import { STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { CapabilityTable } from "../../components/doc/CapabilityTable";
import { Missing, throughInitiative } from "../../components/doc/Missing";
import { DocBody, RelatedGroup, problemsOfCapabilities, relatedAreas, relatedFeatures, relatedPersonas, relatedProblems } from "../../components/doc/Related";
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
import { PersonaReadiness } from "./components/PersonaReadiness";
import { Trail } from "../../components/doc/Trail";

/*
 * An initiative's page, or what shows when it isn't in the projects showing,
 * or the lenses leave nothing of it, such as another initiative than the one
 * showing: then it offers to look through it instead.
 */
export default function InitiativeView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const initiative = find(initiativesShowing(state), id);
  if (!initiative) {
    const hidden = find(state.initiatives, id);
    return <Missing kind="initiative" id={id} instead={hidden ? { href: throughInitiative(id), label: `Look through ${hidden.name}` } : undefined} />;
  }
  return <InitiativePage initiative={initiative} route={route} {...docGo(state)} />;
}

/*
 * An initiative, laid out as every doc page is: under Initiatives in the
 * nav, its name and sentence, and three cards: how ready it is, with how far
 * along its capabilities are in words, what drags it most, and the step that
 * would raise it most. Beside its tabs, who its work is for, each with how
 * ready it is for them, the problems it solves, and the areas and features
 * its capabilities are in. Its tabs are what it is; its steps, before its
 * capabilities, since what's left to do is what an initiative is read for;
 * its capabilities in one list, least ready first, each naming its feature;
 * and last why it stands where it does. Like a persona's page, everything on
 * it counts only its capabilities.
 */
export function InitiativePage({ initiative, route, ...go }: DocPageProps & { initiative: Initiative }) {
  const { state } = go;
  const capabilities = capabilitiesById(state, initiative.capabilities);
  const features = initiative.features.flatMap((id) => find(state.features, id) ?? []);
  const areas = areasOf(state, capabilities).flatMap((id) => find(state.areas, id) ?? []);
  const readiness = initiative.readiness;
  const open = openAcross(state, capabilities, readiness, undefined, false);
  const personas = initiative.personas.flatMap((id) => find(state.personas, id) ?? []);
  const name = initiative.name;
  const best = readiness.steps[0] ?? null;
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: STEPS_TAB, label: "Steps", term: "step", count: stepCount(readiness) || undefined },
    { id: "capabilities", label: "Capabilities", term: "capability", count: capabilities.length },
    WHY_TAB,
  ];
  const landing = landingTab(tabs, aboutIsEmpty("initiative", initiative, go));
  const tab = currentTab(route, tabs, landing);
  const onWhy = tab === WHY_TAB.id;
  return (
    <DocView title={name} route={route}>
      <DocHeader
        state={state}
        kind="initiative"
        doc={initiative}
        trail={<Trail state={state} route={route} />}
        stats={
          <>
            <ReadinessFigure readiness={readiness} of={`Readiness of ${name}`} href={whyHref(onWhy, "readiness")} />
            <DragFigure readiness={readiness} exposure={initiative.exposure} whyHref={whyHref(onWhy, "exposure")} />
            <NextStepFigure readiness={readiness} start={capabilities.find((c) => !c.stability)?.name} />
          </>
        }
      />
      <DocBody
        related={
          <>
            <RelatedGroup
              label="Serves"
              term="persona"
              items={relatedPersonas(personas).map((item) => ({
                ...item,
                after: <PersonaReadiness state={state} persona={item.key} initiative={initiative.id} of={`${name}'s readiness for ${item.name}`} />,
              }))}
            />
            <RelatedGroup label="Solves" term="problem" items={relatedProblems(problemsOfCapabilities(state, capabilities))} />
            <RelatedGroup label="Areas" term="area" items={relatedAreas(areas)} />
            <RelatedGroup label="Features" term="feature" items={relatedFeatures(features)} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === "about" ? (
          <About {...go} kind="initiative" doc={initiative} />
        ) : tab === STEPS_TAB ? (
          <StepsTab
            {...go}
            readiness={readiness}
            forRef={`initiative:${initiative.id}`}
            open={open}
            nothing="Nothing open in it: no open decisions or product gaps are written down on its capabilities."
          />
        ) : tab === "capabilities" ? (
          capabilities.length ? (
            <CapabilityTable state={state} capabilities={capabilities} features initiative={initiative.id} />
          ) : (
            <Empty>None of its capabilities is in the scope showing.</Empty>
          )
        ) : (
          <WhySection>
            <ReadinessWhy readiness={readiness} best={best} />
            <MaturityWhy capabilities={capabilities} />
            <ExposureWhy readiness={readiness} exposure={initiative.exposure} />
          </WhySection>
        )}
      </DocBody>
    </DocView>
  );
}
