// docqet:implements capability:overview
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { MaturityRing } from "../../components/maturity/MaturityRing";
import { Term } from "../../components/term/Term";
import { CapabilityStability } from "../../components/CapabilityLabel";
import { ConceptChips } from "../../components/Concepts";
import { NAMES } from "../../components/names";
import { initiativesOf } from "../../components/Initiatives";
import { areaCapabilities, conceptsOf, find, type Area, type DocqetState } from "../../state";
import { MaturityStat } from "../../components/indexParts";
import { docHref, type Route } from "../../routes";
import { Empty, Section, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocHeader, DocView, SectionCrumb, docGo, type DocPageProps } from "../../components/doc/DocPage";
import { openAcross, OpenTab } from "../../components/doc/Open";
import { StepsList, STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { ABOUT_TAB, About } from "../../components/doc/About";
import { Missing } from "../../components/doc/Missing";
import {
  DocBody,
  RelatedGroup,
  personasOfCapabilities,
  problemsOfCapabilities,
  relatedInitiatives,
  relatedPersonas,
  relatedProblems,
} from "../../components/doc/Related";
import { ExposureFigure, ExposureWhy, ReadinessFigure, ReadinessWhy, WhySection, whyHref } from "../../components/doc/Standing";
import { AreaMaturityWhy } from "./components/MaturityWhy";

/* A feature in an area, as a card that's a link to its page, lit in the accent on hover. */
const featureCardSx: SystemStyleObject<Theme> = {
  display: "flex",
  flexDirection: "column",
  gap: 1,
  px: 2,
  py: 1.75,
  color: "inherit",
  textDecoration: "none",
  bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 2%, transparent)`,
  border: 1,
  borderColor: "divider",
  borderRadius: "10px",
  "&:hover": { bgcolor: "surface.accentSoft", borderColor: "primary.main" },
};

/* An area's page, or what shows when it isn't in the projects showing. */
export default function AreaView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const area = find(state.areas, id);
  if (!area) return <Missing kind="area" id={id} />;
  return <AreaPage area={area} route={route} {...docGo(state)} />;
}

/*
 * An area, laid out as every doc page is: where it sits, under Features in
 * the nav, its name and sentence, and where it stands, readiness, maturity
 * and exposure, each saying in a few words what causes it; beside its tabs,
 * what its capabilities are related to: who they serve, what they solve,
 * the words they use and the initiatives they're in. Its features aren't
 * there: they're its parts, on a tab of their own. Its first tab is what it
 * is and why it stands where it does, its maturity by feature, since that's
 * what an area's maturity weighs; then its features, each with its
 * capabilities, and its steps and what's open across it.
 */
export function AreaPage({ area, route, ...go }: DocPageProps & { area: Area }) {
  const { state, onConcept } = go;
  const features = area.features.flatMap((id) => find(state.features, id) ?? []);
  const capabilities = areaCapabilities(state, area);
  const concepts = conceptsOf(state, area.capabilities);
  const readiness = area.readiness;
  const open = openAcross(capabilities, readiness, { kind: "area", doc: area });
  const best = readiness.steps[0] ?? null;
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "overview", label: "Overview" },
    { id: "features", label: "Features", term: "feature" as const, count: features.length },
    { id: STEPS_TAB, label: "Steps", term: "step" as const, count: stepCount(readiness) || undefined },
  ];
  const tab = currentTab(route, tabs);
  const first = tab === "overview";
  return (
    <DocView title={area.name} route={route}>
      <DocHeader
        state={state}
        kind="area"
        doc={area}
        trail={<SectionCrumb section="features" label="Features" />}
        stats={
          <>
            <ReadinessFigure readiness={readiness} of={`Readiness of ${area.name}`} href={whyHref(first, "readiness")} />
            <MaturityStat
              maturity={area.maturity}
              band={area.band}
              subject="area"
              count={features.filter((f) => f.maturity !== null).length}
              spread={features.map((f) => f.band)}
              of={area.name}
              href={whyHref(first, "maturity")}
            />
            <ExposureFigure readiness={readiness} exposure={area.exposure} of={area.name} href={whyHref(first, "exposure")} />
          </>
        }
      />
      <DocBody
        related={
          <>
            <RelatedGroup label="Serves" term="persona" items={relatedPersonas(personasOfCapabilities(state, capabilities))} empty="Nobody yet" />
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
          <About {...go} kind="area" doc={area} />
        ) : tab === "overview" ? (
          <>
            <WhySection>
              <ReadinessWhy readiness={readiness} best={best} />
              <AreaMaturityWhy features={features} readiness={readiness} />
              <ExposureWhy readiness={readiness} exposure={area.exposure} />
            </WhySection>
          </>
        ) : tab === "features" ? (
          <Section title={<Term id="feature">Features</Term>} count={features.length}>
            {features.length ? (
              <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(260px, 100%), 1fr))", gap: 1.5 }}>
                {features.map((f) => {
                  const caps = f.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
                  return (
                    <Box component="a" key={f.id} href={docHref("feature", f.id)} sx={featureCardSx}>
                      <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 1, fontSize: 14.5 }}>
                        {NAMES.feature.icon}
                        <Box component="strong" sx={{ flex: 1 }}>
                          {f.name}
                        </Box>
                        {f.maturity !== null ? (
                          <MaturityRing progress={f.maturity} subject="feature" size={22} focusable={false} spread={caps.map((c) => c.stability)} />
                        ) : null}
                      </Box>
                      {f.description ? (
                        <Box component="span" sx={{ fontSize: 13, color: "text.secondary" }}>
                          {f.description}
                        </Box>
                      ) : null}
                      <Box component="ul" sx={{ display: "flex", flexDirection: "column", gap: 0.5, fontSize: 13 }}>
                        {caps.map((c) => (
                          <Box component="li" key={c.id} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                            <CapabilityStability level={c.stability} name={c.name} focusable={false} />
                            {c.name}
                          </Box>
                        ))}
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            ) : (
              <Empty>No feature names it yet.</Empty>
            )}
          </Section>
        ) : (
          <>
            <StepsList state={state} readiness={readiness} forRef={`area:${area.id}`} here={area} />
            <OpenTab {...go} open={open} here={area} />
          </>
        )}
      </DocBody>
    </DocView>
  );
}
