// docqet:implements capability:initiative-scope
import { Term } from "../../components/term/Term";
import { NAMES } from "../../components/names";
import { areasOf, find, initiativesShowing, type DocqetState, type Initiative, capabilitiesById } from "../../state";
import { MaturityStat } from "../../components/indexParts";
import { docHref, type Route } from "../../routes";
import { Empty, Section, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { Crumb, DocHeader, DocView, SectionCrumb, docGo, type DocPageProps } from "../../components/doc/DocPage";
import { openAcross, OpenTab } from "../../components/doc/Open";
import { StepsList, STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { ABOUT_TAB, About } from "../../components/doc/About";
import { ReadinessFor } from "../../components/doc/ReadinessParts";
import { CapabilityTable } from "../../components/doc/CapabilityTable";
import { Missing, throughInitiative } from "../../components/doc/Missing";
import { DocBody, RelatedGroup, problemsOfCapabilities, relatedAreas, relatedFeatures, relatedPersonas, relatedProblems } from "../../components/doc/Related";
import { ExposureFigure, ExposureWhy, MaturityWhy, ReadinessFigure, ReadinessWhy, WhySection, whyHref } from "../../components/doc/Standing";
import { PersonaReadiness } from "./components/PersonaReadiness";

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
 * An initiative, laid out as every doc page is: where it sits, under
 * Initiatives in the nav, its name and sentence, and where it stands,
 * readiness, maturity and exposure, each saying in a few words what causes
 * it; beside its tabs, what its work spans and is for: the areas and
 * features its capabilities are in, the personas it's for, each with how
 * ready it is for them, and the problems its capabilities solve. Its first
 * tab is what it is and why it stands where it does; then its
 * capabilities, by feature, each with how ready its part is, and its steps
 * and what's open in them. Like a persona's page, everything on it counts
 * only its capabilities.
 */
export function InitiativePage({ initiative, route, ...go }: DocPageProps & { initiative: Initiative }) {
  const { state } = go;
  const capabilities = capabilitiesById(state, initiative.capabilities);
  const features = initiative.features.flatMap((id) => find(state.features, id) ?? []);
  const loose = capabilities.filter((c) => !c.feature);
  const areas = areasOf(state, capabilities).flatMap((id) => find(state.areas, id) ?? []);
  const readiness = initiative.readiness;
  const open = openAcross(capabilities, readiness, undefined, false);
  const personas = initiative.personas.flatMap((id) => find(state.personas, id) ?? []);
  const name = initiative.name;
  const best = readiness.steps[0] ?? null;
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "overview", label: "Overview" },
    { id: "capabilities", label: "Capabilities", term: "capability" as const, count: capabilities.length },
    { id: STEPS_TAB, label: "Steps", term: "step" as const, count: stepCount(readiness) || undefined },
  ];
  const tab = currentTab(route, tabs);
  const first = tab === "overview";
  return (
    <DocView title={name} route={route}>
      <DocHeader
        state={state}
        kind="initiative"
        doc={initiative}
        trail={<SectionCrumb section="initiatives" label="Initiatives" />}
        stats={
          <>
            <ReadinessFigure readiness={readiness} of={`Readiness of ${name}`} href={whyHref(first, "readiness")} />
            <MaturityStat
              maturity={initiative.maturity}
              band={initiative.band}
              subject="initiative"
              count={capabilities.filter((c) => c.stability).length}
              spread={capabilities.map((c) => c.stability)}
              of={name}
              href={whyHref(first, "maturity")}
            />
            <ExposureFigure readiness={readiness} exposure={initiative.exposure} of={name} href={whyHref(first, "exposure")} />
          </>
        }
      />
      <DocBody
        related={
          <>
            <RelatedGroup label="Areas" term="area" items={relatedAreas(areas)} empty="In no area" />
            <RelatedGroup label="Features" term="feature" items={relatedFeatures(features)} empty="In no feature" />
            <RelatedGroup
              label="Serves"
              term="persona"
              items={relatedPersonas(personas).map((item) => ({
                ...item,
                after: <PersonaReadiness state={state} persona={item.key} initiative={initiative.id} of={`${name}'s readiness for ${item.name}`} />,
              }))}
              empty="Names nobody yet"
            />
            <RelatedGroup label="Solves" term="problem" items={relatedProblems(problemsOfCapabilities(state, capabilities))} empty="No problem yet" />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} />
        {tab === "about" ? (
          <About {...go} kind="initiative" doc={initiative} />
        ) : tab === "overview" ? (
          <>
            <WhySection>
              <ReadinessWhy readiness={readiness} best={best} />
              <MaturityWhy capabilities={capabilities} />
              <ExposureWhy readiness={readiness} exposure={initiative.exposure} />
            </WhySection>
          </>
        ) : tab === "capabilities" ? (
          <>
            {features.map((f) => (
              <Section
                key={f.id}
                title={
                  <Crumb href={docHref("feature", f.id)} icon={NAMES.feature.icon}>
                    {f.name}
                  </Crumb>
                }
                aside={<ReadinessFor state={state} forRef={`feature:${f.id}`} initiative={initiative.id} of={`${f.name}'s readiness in ${name}`} started />}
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
            {!capabilities.length ? <Empty>None of its capabilities is in the scope showing.</Empty> : null}
          </>
        ) : (
          <>
            <StepsList state={state} readiness={readiness} forRef={`initiative:${initiative.id}`} />
            <OpenTab {...go} open={open} nothing="Nothing open in it: no open decisions or product gaps are written down on its capabilities." />
          </>
        )}
      </DocBody>
    </DocView>
  );
}
