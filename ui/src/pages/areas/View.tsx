// docqet:implements capability:view-problems-at-a-glance
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { MaturityRing } from "../../components/maturity/MaturityRing";
import { Term } from "../../components/term/Term";
import { CapabilityStability } from "../../components/CapabilityLabel";
import { ConceptChips } from "../../components/Concepts";
import { NAMES } from "../../components/names";
import { initiativesOf } from "../../components/Initiatives";
import { InlineMarkdown } from "../../components/markdown/Markdown";
import { areaCapabilities, conceptsOf, find, type Area, type DocqetState } from "../../state";
import { docHref, type Route } from "../../routes";
import { Empty, Section, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocHeader, DocView, docGo, type DocPageProps } from "../../components/doc/DocPage";
import { openAcross, StepsTab } from "../../components/doc/Open";
import { STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { TradeoffsTab } from "../../components/doc/TradeoffsTab";
import { Missing } from "../../components/doc/Missing";
import {
  DocBody,
  RelatedGroup,
  personasOfCapabilities,
  problemsOfCapabilities,
  relatedConstraints,
  relatedInitiatives,
  relatedPersonas,
  relatedProblems,
} from "../../components/doc/Related";
import { DragFigure, ExposureWhy, NextStepFigure, ReadinessFigure, ReadinessWhy, WHY_TAB, WhySection, whyHref } from "../../components/doc/Standing";
import { AreaMaturityWhy } from "./components/MaturityWhy";
import { Trail } from "../../components/doc/Trail";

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
 * An area, laid out as every doc page is: under Features in the nav, its
 * name and sentence, and three cards: how ready it is, with how far along
 * its capabilities are in words, what drags it most, and the step that would
 * raise it most. Beside its tabs, what its capabilities are related to: who
 * they serve, what they solve, the constraints they keep to, the words they
 * use and the initiatives they're in. Its features aren't there: they're its
 * parts, on a tab of their own. Its tabs are what it is, its features, each
 * with its capabilities, the tradeoffs it's made, its steps, and last why it stands where it does,
 * with its maturity by feature, since that's what an area's maturity weighs.
 */
export function AreaPage({ area, route, ...go }: DocPageProps & { area: Area }) {
  const { state, onConcept } = go;
  const features = area.features.flatMap((id) => find(state.features, id) ?? []);
  const capabilities = areaCapabilities(state, area);
  const ids = new Set(capabilities.map((c) => c.id));
  const concepts = conceptsOf(state, area.capabilities);
  const constraints = state.constraints.filter((c) => c.capabilities.some((id) => ids.has(id)));
  const readiness = area.readiness;
  const open = openAcross(state, capabilities, readiness, area);
  const best = readiness.steps[0] ?? null;
  const tradeoffs = area.tradeoffs.length;
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "features", label: "Features", term: "feature", count: features.length },
    ...(tradeoffs ? [{ id: "tradeoffs", label: "Tradeoffs", term: "tradeoff" as const, count: tradeoffs }] : []),
    { id: STEPS_TAB, label: "Steps", term: "step", count: stepCount(readiness) || undefined },
    WHY_TAB,
  ];
  const landing = landingTab(tabs, aboutIsEmpty("area", area, go));
  const tab = currentTab(route, tabs, landing);
  const onWhy = tab === WHY_TAB.id;
  return (
    <DocView title={area.name} route={route}>
      <DocHeader
        state={state}
        kind="area"
        doc={area}
        trail={<Trail state={state} route={route} />}
        stats={
          <>
            <ReadinessFigure readiness={readiness} of={`Readiness of ${area.name}`} href={whyHref(onWhy, "readiness")} />
            <DragFigure readiness={readiness} exposure={area.exposure} whyHref={whyHref(onWhy, "exposure")} />
            <NextStepFigure readiness={readiness} start={capabilities.find((c) => !c.stability)?.name} />
          </>
        }
      />
      <DocBody
        related={
          <>
            <RelatedGroup label="Serves" term="persona" items={relatedPersonas(personasOfCapabilities(state, capabilities))} />
            <RelatedGroup label="Solves" term="problem" items={relatedProblems(problemsOfCapabilities(state, capabilities))} />
            <RelatedGroup label="Keeps to" term="constraint" items={relatedConstraints(constraints)} />
            {concepts.length ? (
              <RelatedGroup label="Words it uses" term="concept">
                <ConceptChips concepts={concepts} onOpen={onConcept} />
              </RelatedGroup>
            ) : null}
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === "about" ? (
          <About {...go} kind="area" doc={area} />
        ) : tab === "features" ? (
          <Section title={<Term id="feature">Features</Term>}>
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
                          <InlineMarkdown text={f.description} />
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
        ) : tab === "tradeoffs" ? (
          <TradeoffsTab
            {...go}
            doc={area}
            tradeoffs={area.tradeoffs}
            note="Choices made on purpose for it, each with the benefit and drawback that came with it."
          />
        ) : tab === STEPS_TAB ? (
          <StepsTab {...go} readiness={readiness} forRef={`area:${area.id}`} open={open} here={area} />
        ) : (
          <WhySection>
            <ReadinessWhy readiness={readiness} best={best} />
            <AreaMaturityWhy features={features} readiness={readiness} />
            <ExposureWhy readiness={readiness} exposure={area.exposure} />
          </WhySection>
        )}
      </DocBody>
    </DocView>
  );
}
